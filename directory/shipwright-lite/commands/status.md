---
description: "Show the honest status: done % (QA passed), incl. built %, the current sprint, fails, blockers and what's waiting on you"
---

Work out the status from the project's files, following the `honest-status` skill: read
`.shipwright/config.json` for the paths, then the user stories, `dev.json`, `verdicts.json` and
`sprints.json`. Give every active AC one state, count, and rewrite the status page
(`docs/STATUS.md` by default) in the order the skill gives.

Also warn about any id in `dev.json` or `verdicts.json` that isn't in the user stories.

Report briefly: done % and incl. built %, P0 %, the current sprint's numbers, open QA fails,
blocked items, what's waiting on the human, and any warnings. Link the status page. Always say
that done means QA passed, and built is not done.
