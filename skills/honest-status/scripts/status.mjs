#!/usr/bin/env node
// shipwright status engine. Dependency-free (Node >= 18).
//
//   node status.mjs [--root <dir>] --backlog   regenerate the backlog from the user stories
//   node status.mjs [--root <dir>]             merge backlog + dev + QA + sprints into the status page
//   node status.mjs [--root <dir>] --json      same, and print a JSON summary on stdout
//
// An acceptance criterion (AC) is done ONLY when QA has given it `pass`. "Built" (developer) never
// counts as done. Every path, heading pattern and the timezone come from `.shipwright/config.json`.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';

// ---------- config ----------
const DEFAULTS = {
  project: 'Project',
  owner: { name: 'the owner' },
  timezone: 'UTC',
  paths: {
    stories: 'docs/USER_STORIES.md',
    status: 'docs/STATUS.md',
    backlog: 'docs/status/backlog.json',
    dev: 'docs/status/dev.json',
    sprints: 'docs/status/sprints.json',
    verdicts: 'docs/qa/verdicts.json',
    snapshot: '.shipwright/last-snapshot.json',
  },
  stories: {
    epicHeading: '^## Epic (\\S+?):? (.+)$',
    storyHeading: '^### (\\S+) (.+?) \\((P\\d)(?:, ?([^)]*))?\\)',
    globalHeading: '^## Global acceptance criteria',
    globalRow: '^\\| *(G-\\d+) *\\| *(.+?) *\\|$',
    stopHeading: '^## (Backlog|Later|Phase 2|Out of scope)',
  },
};

function parseArgs(argv) {
  const a = { root: process.cwd(), backlog: false, json: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--root') a.root = resolve(argv[++i]);
    else if (argv[i] === '--backlog') a.backlog = true;
    else if (argv[i] === '--json') a.json = true;
    else if (argv[i] === '--help' || argv[i] === '-h') a.help = true;
  }
  return a;
}

function loadConfig(root) {
  const p = join(root, '.shipwright/config.json');
  const user = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {};
  return {
    ...DEFAULTS,
    ...user,
    owner: { ...DEFAULTS.owner, ...(user.owner || {}) },
    paths: { ...DEFAULTS.paths, ...(user.paths || {}) },
    stories: { ...DEFAULTS.stories, ...(user.stories || {}) },
  };
}

// ---------- helpers ----------
const sha = (s) => createHash('sha256').update(s).digest('hex');
const short = (s) => sha(s).slice(0, 12);
const hasOpen = (s) => /⚠/.test(s);
const isWaived = (s) => /^~~.*~~$/.test(s.trim());
const pct = (a, b) => (b ? `${(Math.round((a / b) * 1000) / 10).toFixed(1)}%` : 'n/a');
const bar = (a, b, w = 30) => {
  const n = b ? Math.round((a / b) * w) : 0;
  return '`[' + '#'.repeat(n) + '-'.repeat(w - n) + ']`';
};
const trunc = (s, n = 90) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const cellSafe = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

function readJson(root, p, fallback) {
  const f = join(root, p);
  if (!existsSync(f)) return fallback;
  try {
    return JSON.parse(readFileSync(f, 'utf8'));
  } catch (e) {
    throw new Error(`${p} is not valid JSON: ${e.message}`);
  }
}
function writeFile(root, p, content) {
  const f = join(root, p);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, content);
}
function nowIn(tz) {
  const d = new Date();
  const date = d.toLocaleDateString('en-GB', { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric' });
  const time = d.toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' });
  const iso = d.toLocaleDateString('en-CA', { timeZone: tz }); // YYYY-MM-DD
  return { text: `${date}, ${time} (${tz})`, iso };
}
function table(head, rows) {
  if (!rows.length) return '';
  return [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cellSafe).join(' | ')} |`)].join('\n');
}

// ---------- backlog: parse the user stories ----------
export function parseStories(md, cfg) {
  const re = Object.fromEntries(Object.entries(cfg.stories).map(([k, v]) => [k, new RegExp(v)]));
  const items = [];
  const epics = {};
  let section = null; // 'stories' | 'global' | null
  let epic = null;
  let story = null;
  let n = 0;
  let last = null; // last AC, for continuation lines
  const seen = new Set();

  for (const raw of md.split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '');
    let m;
    if (re.stopHeading.test(line)) { section = null; story = null; last = null; continue; }
    if (re.globalHeading.test(line)) { section = 'global'; story = null; last = null; continue; }
    if ((m = line.match(re.epicHeading))) { section = 'stories'; epic = m[1]; epics[epic] = m[2].trim(); story = null; last = null; continue; }
    if (section === 'stories' && (m = line.match(re.storyHeading))) {
      story = { id: m[1], title: m[2].trim(), priority: m[3], when: (m[4] || '').trim(), open: hasOpen(line) };
      n = 0; last = null;
      continue;
    }
    if (/^#{1,3} /.test(line)) { // any other heading ends the current story
      if (/^#{1,2} /.test(line)) section = null;
      story = null; last = null;
      continue;
    }
    if (section === 'global' && (m = line.match(re.globalRow))) {
      const text = m[2].trim();
      items.push({ id: m[1], story: m[1], story_title: 'Global acceptance criteria', epic: 'G', priority: null, text, kind: 'global', open_question: hasOpen(text), hash: short(text) });
      continue;
    }
    if (section === 'stories' && story) {
      if ((m = line.match(/^- (.+)$/))) {
        n += 1;
        const text = m[1].trim();
        const id = `${story.id}.${n}`;
        if (seen.has(id)) throw new Error(`Duplicate AC id ${id}: two stories share the id ${story.id}`);
        seen.add(id);
        last = { id, story: story.id, story_title: story.title, epic, priority: story.priority, when: story.when, text, kind: 'story', open_question: hasOpen(text) || story.open, waived: isWaived(text) };
        items.push(last);
      } else if (last && /^\s{2,}\S/.test(line) && !/^\s*- /.test(line)) {
        last.text += ' ' + line.trim(); // wrapped bullet
      } else if (line.trim() === '') {
        // blank line keeps the story open
      } else if (!/^\s/.test(line)) {
        last = null; // a paragraph between bullets ends continuation
      }
    }
  }
  for (const it of items) if (!it.hash) { it.hash = short(it.text); it.open_question = it.open_question || hasOpen(it.text); it.waived = it.waived || isWaived(it.text); }
  return { epics, items };
}

function buildBacklog(root, cfg) {
  const p = join(root, cfg.paths.stories);
  if (!existsSync(p)) throw new Error(`No user stories at ${cfg.paths.stories}. Run /shipwright-lite:init or set paths.stories in .shipwright/config.json.`);
  const md = readFileSync(p, 'utf8');
  const { epics, items } = parseStories(md, cfg);
  if (!items.some((i) => i.kind === 'story')) throw new Error(`No acceptance criteria found in ${cfg.paths.stories}. Check stories.epicHeading / stories.storyHeading in .shipwright/config.json.`);
  const backlog = { generated_from: cfg.paths.stories, source_sha256: sha(md).slice(0, 16), generated: new Date().toISOString(), epics, items };
  writeFile(root, cfg.paths.backlog, JSON.stringify(backlog, null, 2) + '\n');
  return backlog;
}

// ---------- merge ----------
// state per AC: done | fail | reverify | built | in_progress | blocked | todo
export function stateOf(item, dev, qa) {
  const q = qa[item.id];
  const d = dev[item.id];
  if (q?.hash && q.hash !== item.hash && (q.verdict === 'pass' || d?.status === 'built')) return 'reverify';
  if (q?.verdict === 'pass') return 'done';
  if (q?.verdict === 'fail') return d?.status === 'built' && d?.fix_awaiting_qa ? 'built' : 'fail';
  if (q?.verdict === 'blocked' || d?.status === 'blocked') return 'blocked';
  if (d?.status === 'built') return 'built';
  if (d?.status === 'in_progress') return 'in_progress';
  return 'todo';
}

function tally(list, dev, qa) {
  const t = { total: 0, done: 0, built: 0, fail: 0, blocked: 0, in_progress: 0, reverify: 0 };
  for (const it of list) {
    const s = stateOf(it, dev, qa);
    t.total++;
    if (s === 'done') { t.done++; t.built++; }
    else if (s === 'built') t.built++;
    else if (s in t) t[s]++;
  }
  return t;
}
const statusWord = (t) =>
  t.total === 0 ? '[empty]' : t.done === t.total ? '[done]' : t.fail ? '[fail]' : t.reverify ? '[re-verify]' : t.blocked && t.built + t.blocked >= t.total ? '[blocked]' : t.built === t.total ? '[built, awaiting QA]' : t.built || t.in_progress ? '[in progress]' : '[todo]';

function currentSprint(sprints, todayIso) {
  const list = sprints.sprints || [];
  return list.find((s) => s.current) || list.find((s) => s.status !== 'closed' && s.start <= todayIso && todayIso <= s.end) || null;
}

export function run(root, { backlog: regen = false } = {}) {
  const cfg = loadConfig(root);
  const warnings = [];
  let backlog = readJson(root, cfg.paths.backlog, null);
  if (regen || !backlog) backlog = buildBacklog(root, cfg);

  const storiesPath = join(root, cfg.paths.stories);
  if (existsSync(storiesPath) && sha(readFileSync(storiesPath, 'utf8')).slice(0, 16) !== backlog.source_sha256)
    warnings.push(`${cfg.paths.stories} changed since the backlog was generated. Run the status script with --backlog.`);

  const dev = readJson(root, cfg.paths.dev, {});
  const qa = readJson(root, cfg.paths.verdicts, {});
  const sprints = readJson(root, cfg.paths.sprints, { sprints: [], human_actions: [] });
  for (const k of ['_comment', '_schema']) { delete dev[k]; delete qa[k]; }

  const ids = new Set(backlog.items.map((i) => i.id));
  const unknownDev = Object.keys(dev).filter((k) => !ids.has(k) && !k.startsWith('_'));
  const unknownQa = Object.keys(qa).filter((k) => !ids.has(k) && !k.startsWith('_') && !/^D-/.test(k));
  if (unknownDev.length) warnings.push(`dev.json has ids not in the backlog: ${unknownDev.map((x) => '`' + x + '`').join(', ')}.`);
  if (unknownQa.length) warnings.push(`verdicts.json has ids not in the backlog: ${unknownQa.map((x) => '`' + x + '`').join(', ')}.`);

  const active = backlog.items.filter((i) => !i.waived);
  const storyItems = active.filter((i) => i.kind === 'story');
  const globals = active.filter((i) => i.kind === 'global');
  const waived = backlog.items.filter((i) => i.waived);
  const now = nowIn(cfg.timezone);
  const cur = currentSprint(sprints, now.iso);
  const byStory = new Map();
  for (const it of storyItems) { if (!byStory.has(it.story)) byStory.set(it.story, []); byStory.get(it.story).push(it); }

  const all = tally(storyItems, dev, qa);
  const p0 = tally(storyItems.filter((i) => i.priority === 'P0'), dev, qa);

  // sprint-close checks
  for (const s of sprints.sprints || []) {
    if (s.status !== 'closed') continue;
    const scope = sprintItems(s, byStory, storyItems);
    for (const it of scope) {
      const st = stateOf(it, dev, qa);
      if (st !== 'done' && !s.open_acs?.[it.id]) warnings.push(`${s.name} is closed but \`${it.id}\` (${st}) has no outcome in open_acs (blocked or deferred).`);
    }
  }

  const out = [];
  out.push(`# Development status: ${cfg.project}`, '');
  out.push('> Generated by the shipwright status script. Do not edit by hand.', '');
  out.push(`- **Last updated:** ${now.text}`);
  if (cur) {
    out.push(`- **Current sprint:** ${cur.name}${cur.start ? ` (${cur.start} to ${cur.end})` : ''}`);
    if (cur.goal) out.push(`- **Sprint goal:** ${cur.goal}`);
  } else out.push('- **Current sprint:** none marked current');
  const closed = (sprints.sprints || []).filter((s) => s.status === 'closed').map((s) => `${s.name}${s.closed ? ` (${s.closed})` : ''}`);
  if (closed.length) out.push(`- **Closed:** ${closed.join(', ')}`);
  out.push('');
  for (const w of warnings) out.push(`> [warning] ${w}`, '');

  out.push('## Headline', '');
  out.push(table(['Measure', 'Value', 'Progress'], [
    ['Done (QA pass)', `${pct(all.done, all.total)} (${all.done} of ${all.total} ACs)`, bar(all.done, all.total)],
    ['Incl. built, awaiting QA', `${pct(all.built, all.total)} (${all.built} of ${all.total})`, bar(all.built, all.total)],
    ['P0 done (QA pass)', `${pct(p0.done, p0.total)} (${p0.done} of ${p0.total})`, bar(p0.done, p0.total)],
  ]), '');
  out.push(`In progress: ${all.in_progress} · Blocked: ${all.blocked} · QA fails open: ${all.fail} · Needs re-verification: ${all.reverify}`, '');
  out.push('**How this is counted.** An acceptance criterion (AC) is done only when QA has given it `pass`. "Built" without a QA pass is not done. When an AC\'s text changes after QA passed it, it shows `[re-verify]` until QA checks it again. Global criteria apply to every story and are tracked separately.' + (waived.length ? ` Waived ACs (struck through) are left out: ${waived.map((i) => '`' + i.id + '`').join(', ')}.` : ''), '');

  let sprintSummary = null;
  if (cur) {
    const scope = sprintItems(cur, byStory, storyItems);
    const t = tally(scope, dev, qa);
    sprintSummary = { name: cur.name, ...t };
    out.push(`## Current sprint: ${cur.name}`, '');
    const rows = [];
    for (const sid of cur.stories || []) {
      const list = byStory.get(sid) || [];
      const st = tally(list, dev, qa);
      rows.push([sid, trunc(list[0]?.story_title ?? 'unknown story'), list[0]?.priority ?? '', `${st.done} / ${st.built} / ${st.total}`, statusWord(st)]);
    }
    for (const id of cur.carried_acs || []) {
      const it = storyItems.find((i) => i.id === id);
      if (!it) { rows.push([id, 'not in the backlog', '', '', '[unknown]']); continue; }
      const st = tally([it], dev, qa);
      rows.push([`${id} (carried)`, trunc(it.text, 70), it.priority, `${st.done} / ${st.built} / ${st.total}`, statusWord(st)]);
    }
    out.push(table(['Story', 'Title', 'Priority', 'ACs done / built / total', 'Status'], rows), '');
    out.push(`Sprint progress: ${pct(t.done, t.total)} done, ${pct(t.built, t.total)} incl. built (${t.done} / ${t.built} / ${t.total} ACs) ${bar(t.done, t.total, 20)}`, '');
    if (cur.note) out.push(`Note: ${cur.note}`, '');
  }

  out.push('## By epic', '');
  const epicRows = Object.entries(backlog.epics || {}).map(([e, title]) => {
    const t = tally(storyItems.filter((i) => i.epic === e), dev, qa);
    return [`${e} ${title}`, t.total, t.done, t.built, pct(t.done, t.total), t.fail, t.blocked];
  });
  out.push(table(['Epic', 'ACs', 'Done', 'Built', '% done', 'QA fails', 'Blocked'], epicRows), '');

  out.push('## By priority', '');
  const pris = [...new Set(storyItems.map((i) => i.priority))].sort();
  out.push(table(['Priority', 'ACs', 'Done', 'Built', '% done'], pris.map((p) => { const t = tally(storyItems.filter((i) => i.priority === p), dev, qa); return [p, t.total, t.done, t.built, pct(t.done, t.total)]; })), '');

  out.push('## Blockers and risks', '');
  const fails = storyItems.filter((i) => stateOf(i, dev, qa) === 'fail').map((i) => [i.id, qa[i.id]?.severity ?? '', trunc(qa[i.id]?.note ?? i.text, 110)]);
  const sevRank = { blocker: 0, should_fix: 1 };
  fails.sort((a, b) => (sevRank[a[1]] ?? 2) - (sevRank[b[1]] ?? 2));
  const blocked = storyItems.filter((i) => stateOf(i, dev, qa) === 'blocked').map((i) => [i.id, trunc(dev[i.id]?.note || qa[i.id]?.note || i.text, 120)]);
  const reverify = storyItems.filter((i) => stateOf(i, dev, qa) === 'reverify').map((i) => [i.id, trunc(i.text, 120)]);
  if (fails.length) out.push('**QA fails open**', '', table(['AC', 'Severity', 'Finding'], fails), '');
  if (blocked.length) out.push('**Blocked**', '', table(['AC', 'Why'], blocked), '');
  if (reverify.length) out.push('**Changed since QA passed it (re-verify)**', '', table(['AC', 'Text now'], reverify), '');
  if (!fails.length && !blocked.length && !reverify.length) out.push('Nothing blocked.', '');

  const actions = (sprints.human_actions || []).filter((a) => a.status !== 'done');
  out.push(`## Waiting on ${cfg.owner.name}`, '');
  out.push(actions.length ? table(['Action', 'Due', 'Why'], actions.map((a) => [(a.status === 'blocked' ? '[blocking] ' : '') + a.action, a.due ?? '', a.why ?? ''])) : 'Nothing.', '');

  if (globals.length) {
    out.push('## Global criteria (checked by QA story by story)', '');
    out.push(table(['ID', 'Criterion', 'QA'], globals.map((g) => [g.id, trunc(g.text, 100), qa[g.id]?.verdict ?? 'not yet'])), '');
  }

  // recent changes since the previous run
  const snapshot = Object.fromEntries(backlog.items.map((i) => [i.id, stateOf(i, dev, qa)]));
  const prev = readJson(root, cfg.paths.snapshot, null);
  if (prev?.states) {
    const moved = Object.entries(snapshot).filter(([id, s]) => prev.states[id] && prev.states[id] !== s).map(([id, s]) => [id, prev.states[id], s]);
    out.push('## Changes since the last run', '');
    out.push(moved.length ? table(['AC', 'Was', 'Now'], moved) : 'No AC changed state.', '');
  }
  writeFile(root, cfg.paths.snapshot, JSON.stringify({ at: new Date().toISOString(), states: snapshot }, null, 2) + '\n');
  writeFile(root, cfg.paths.status, out.join('\n').replace(/\n{3,}/g, '\n\n'));

  return { project: cfg.project, done: all.done, built: all.built, total: all.total, pct_done: pct(all.done, all.total), pct_built: pct(all.built, all.total), p0: pct(p0.done, p0.total), fails: all.fail, blocked: all.blocked, reverify: all.reverify, sprint: sprintSummary, human_actions_open: actions.length, warnings };
}

function sprintItems(s, byStory, storyItems) {
  const out = [];
  for (const sid of s.stories || []) out.push(...(byStory.get(sid) || []));
  for (const id of s.carried_acs || []) { const it = storyItems.find((i) => i.id === id); if (it) out.push(it); }
  return out;
}

// ---------- cli ----------
const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node status.mjs [--root <dir>] [--backlog] [--json]');
    process.exit(0);
  }
  try {
    const s = run(args.root, { backlog: args.backlog });
    if (args.json) console.log(JSON.stringify(s, null, 2));
    else {
      console.log(`${s.project}: ${s.pct_done} done (${s.done}/${s.total} ACs), ${s.pct_built} incl. built; P0 ${s.p0}; fails ${s.fails}, blocked ${s.blocked}, re-verify ${s.reverify}`);
      if (s.sprint) console.log(`${s.sprint.name}: ${s.sprint.done}/${s.sprint.total} done, ${s.sprint.built} built`);
      for (const w of s.warnings) console.log(`warning: ${w}`);
    }
  } catch (e) {
    console.error(`status: ${e.message}`);
    process.exit(1);
  }
}
