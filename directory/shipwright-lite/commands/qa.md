---
description: "Run the QA agent on built work, or retest after a fix, then refresh the status page"
argument-hint: "[story ids, or fails, or built]"
---

# QA

Scope: the story ids, `fails` or `built` given with the command (default: every AC that is built but not passed, plus open fails)

1. Work out each AC's state as the `honest-status` skill describes, and list the ACs in scope.
2. Check nobody else is already running QA here (uncommitted changes under the QA paths, running
   test processes). If so, stop and ask the human.
3. Run the `qa` agent on the scope.
4. Refresh the status page as `/shipwright-lite:status` does.
5. Report: verify result, verdict counts, fails by severity with repros, and what's next (a fix
   round, or more building).
