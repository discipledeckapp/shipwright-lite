---
description: Show the honest status - done % (QA passed), incl. built %, the current sprint, fails, blockers and what's waiting on you
argument-hint: [--backlog]
allowed-tools: [Read, Bash]
---

Run `node "${CLAUDE_PLUGIN_ROOT}/skills/honest-status/scripts/status.mjs" --json $ARGUMENTS` from the
project root (add `--backlog` if it warns the stories changed). It also writes the status page
(`docs/STATUS.md` by default).

Report briefly: done % and incl. built %, P0 %, the current sprint's numbers, open QA fails,
blocked items, what's waiting on the human, and any warnings. Link the status page. Always say
that done means QA passed, and built is not done.
