---
description: Run the QA agent on built work, or retest after a fix, then refresh the status page
argument-hint: [story ids | "fails" | "built"]
allowed-tools: [Read, Glob, Grep, Bash, Agent]
---

# QA

Arguments: $ARGUMENTS (default: every AC that is built but not passed, plus open fails)

1. Run `node "${CLAUDE_PLUGIN_ROOT}/skills/honest-status/scripts/status.mjs" --json` and list the
   ACs in scope.
2. Check nobody else is already running QA here (uncommitted changes under the QA paths, running
   test processes). If so, stop and ask the human.
3. Run the `qa` agent on the scope.
4. Run the status script again to refresh the status page.
5. Report: verify result, verdict counts, fails by severity with repros, and what's next (a fix
   round, or more building).
