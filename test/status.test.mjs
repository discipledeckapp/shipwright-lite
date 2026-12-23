import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../skills/honest-status/scripts/status.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const fresh = () => { const d = mkdtempSync(join(tmpdir(), 'sw-')); cpSync(join(here, 'fixture'), d, { recursive: true }); return d; };

test('backlog: story ACs, wrapped bullets, waived, globals; intro and backlog section excluded', () => {
  const d = fresh();
  run(d, { backlog: true });
  const b = JSON.parse(readFileSync(join(d, 'docs/status/backlog.json'), 'utf8'));
  const ids = b.items.map((i) => i.id);
  assert.deepEqual(ids, ['G-1', 'G-2', 'E1-1.1', 'E1-1.2', 'E1-1.3', 'E1-2.1', 'E1-2.2', 'E2-1.1']);
  const it = (id) => b.items.find((i) => i.id === id);
  assert.equal(it('E1-1.2').text, 'Confirmation email is sent within one minute.');
  assert.equal(it('E1-1.3').waived, true);
  assert.equal(it('E1-2.1').open_question, true, 'story-level ⚠️ marks its ACs');
  assert.equal(it('G-2').open_question, true);
  assert.equal(it('E2-1.1').priority, 'P0');
});

test('done counts only QA pass; built never counts as done; waived left out', () => {
  const d = fresh();
  const s = run(d, { backlog: true });
  assert.equal(s.total, 5);
  assert.equal(s.done, 1);
  assert.equal(s.built, 1, 'E1-1.2 is built but has an open fail, so it is not counted as built');
  assert.equal(s.fails, 1);
  assert.equal(s.blocked, 1);
  assert.equal(s.sprint.total, 3, 'sprint = E1-1 (2 active ACs) + carried E2-1.1');
  const page = readFileSync(join(d, 'docs/STATUS.md'), 'utf8');
  assert.match(page, /QA fails open/);
  assert.match(page, /\[blocking\] Get payment provider keys/);
  assert.doesNotMatch(page, /\| Old \|/);
});

test('changing an AC after QA passed it marks it re-verify and warns the backlog is stale', () => {
  const d = fresh();
  run(d, { backlog: true });
  const b = JSON.parse(readFileSync(join(d, 'docs/status/backlog.json'), 'utf8'));
  const qa = JSON.parse(readFileSync(join(d, 'docs/qa/verdicts.json'), 'utf8'));
  qa['E1-1.1'].hash = b.items.find((i) => i.id === 'E1-1.1').hash;
  writeFileSync(join(d, 'docs/qa/verdicts.json'), JSON.stringify(qa));
  const p = join(d, 'docs/USER_STORIES.md');
  writeFileSync(p, readFileSync(p, 'utf8').replace('Email and password sign-up.', 'Email, password and passkey sign-up.'));
  const stale = run(d);
  assert.ok(stale.warnings.some((w) => /changed since the backlog/.test(w)));
  const s = run(d, { backlog: true });
  assert.equal(s.reverify, 1);
  assert.equal(s.done, 0);
});

test('closed sprint with an open AC and no outcome warns', () => {
  const d = fresh();
  const p = join(d, 'docs/status/sprints.json');
  const sp = JSON.parse(readFileSync(p, 'utf8'));
  sp.sprints[0].status = 'closed'; sp.sprints[0].current = false;
  writeFileSync(p, JSON.stringify(sp));
  const s = run(d, { backlog: true });
  assert.ok(s.warnings.some((w) => /E1-1.2/.test(w) && /no outcome/.test(w)));
});

test('unknown ids in dev.json and verdicts.json are reported', () => {
  const d = fresh();
  const p = join(d, 'docs/status/dev.json');
  writeFileSync(p, JSON.stringify({ ...JSON.parse(readFileSync(p, 'utf8')), 'E7-7.7': { status: 'built' } }));
  const s = run(d, { backlog: true });
  assert.ok(s.warnings.some((w) => /E7-7.7/.test(w)));
});

test('changes since the last run are listed', () => {
  const d = fresh();
  run(d, { backlog: true });
  const p = join(d, 'docs/qa/verdicts.json');
  writeFileSync(p, JSON.stringify({ ...JSON.parse(readFileSync(p, 'utf8')), 'E1-1.2': { verdict: 'pass' } }));
  run(d);
  assert.match(readFileSync(join(d, 'docs/STATUS.md'), 'utf8'), /\| E1-1\.2 \| fail \| done \|/);
});
