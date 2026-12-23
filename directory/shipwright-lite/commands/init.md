---
description: "Set up shipwright-lite in this repo: config, a user stories file with numbered acceptance criteria, and the status and QA files"
argument-hint: "[project name]"
---

# Init

Project name: the one given with the command (default: the repo folder name).

1. If `.shipwright/config.json` already exists, stop and say so. Never overwrite existing files.
2. Create these files, skipping any that already exist:

   `.shipwright/config.json` (set `project`, and `commands.verify` to the project's real test
   command if you can tell what it is):
   ```json
   {
     "project": "Project name",
     "owner": { "name": "the owner" },
     "paths": {
       "prd": "docs/PRD.md",
       "stories": "docs/USER_STORIES.md",
       "decisions": "docs/DECISIONS.md",
       "status": "docs/STATUS.md",
       "dev": "docs/status/dev.json",
       "sprints": "docs/status/sprints.json",
       "verdicts": "docs/qa/verdicts.json",
       "testPlan": "docs/qa/TEST_PLAN.md",
       "qaReports": "docs/qa/reports",
       "qaTests": "tests/qa"
     },
     "commands": { "verify": "<the project's test command>" },
     "humanOwnedPaths": []
   }
   ```

   `docs/USER_STORIES.md`:
   ```markdown
   # User stories

   Format: see the shipwright-lite `honest-status` skill. Append new ACs at the end of a story;
   strike through (~~…~~) to waive; ⚠️ marks an open question.

   ## Global acceptance criteria

   | ID | Criterion |
   |---|---|
   | G-1 | <a rule every story must meet> |

   ## Epic E1: <first epic>

   ### E1-1 <first story> (P0, sprint 1)
   **As a** <role>, **I want** <capability>, **so that** <outcome>.

   - <observable, testable behaviour>
   ```

   `docs/status/dev.json` and `docs/qa/verdicts.json`: `{}`

   `docs/status/sprints.json`: `{ "sprints": [], "human_actions": [] }`

3. If the repo already has a spec, issues or a feature list, offer to write the first user stories
   from them. Anything already built is recorded in `docs/status/dev.json` as `built`, never as
   done: only QA makes it done.
4. Show the first status as `/shipwright-lite:status` does.
5. Tell the human the next steps: write or review the stories, build, then `/shipwright-lite:qa`
   and `/shipwright-lite:status`.
