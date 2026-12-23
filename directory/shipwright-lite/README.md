# Shipwright Lite (Claude directory edition)

**An honest status page for Claude Code projects.** Your project becomes a list of numbered
acceptance criteria, and a criterion counts as done only when an independent QA agent has passed
it and cited the test.

- **`/shipwright-lite:init`** sets up a user stories file with numbered acceptance criteria, plus
  the status and QA files.
- **A `qa` agent** runs your test suite first, then judges each criterion against its text. Every
  pass needs evidence; every fail needs a repro, a severity and a false-positive check. It never
  edits product code.
- **`/shipwright-lite:qa`** runs it and refreshes the status page.
- **`/shipwright-lite:status`** shows done % (QA passed), built %, P0 %, the current sprint, open
  fails, blockers and what's waiting on you, and flags criteria whose text changed after QA
  passed them.

This edition is plain Markdown: Claude works out the status page by following the rules in the
`honest-status` skill. The edition at the root of
[the repository](https://github.com/discipledeckapp/shipwright-lite) does the counting with a
dependency-free Node script instead.

## Install

Once it is listed, find it in the Claude plugin directory, or install the script edition from GitHub:

```
/plugin marketplace add discipledeckapp/shipwright-lite
/plugin install shipwright-lite@shipwright-lite
```

## Want the whole team?

Shipwright Lite is the free core of **[Shipwright](https://growthfigures.com/shipwright)**, which
adds developer, UX designer and Scrum Master agents, a delivery loop that closes and ships sprints
on its own, kickoff for new and existing projects, parallel agents in git worktrees, and learning
and autonomous modes. From $5.

## Licence

MIT. Copyright (c) 2026 Growth Figures Limited.
