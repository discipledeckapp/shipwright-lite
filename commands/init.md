---
description: Set up shipwright-lite in this repo - config, a user stories file with numbered acceptance criteria, and the status and QA files
argument-hint: [project name]
allowed-tools: [Read, Write, Glob, Bash]
---

# Init

Arguments: $ARGUMENTS (the project name; default: the repo folder name)

1. If `.shipwright/config.json` already exists, stop and say so. Never overwrite existing files.
2. Copy the templates from `${CLAUDE_PLUGIN_ROOT}/templates/` into the project root:
   `dot-shipwright/config.json` → `.shipwright/config.json`, and everything under `docs/` → `docs/`,
   skipping any file that already exists. Set `project` in the config to the project name, and
   `commands.verify` to the project's real test command if you can tell what it is.
3. If the repo already has a spec, issues or a feature list, offer to write the first user stories
   from them in `docs/USER_STORIES.md` (format in the `honest-status` skill). Anything already
   built is recorded in `docs/status/dev.json` as `built`, never as done: only QA makes it done.
4. Run `node "${CLAUDE_PLUGIN_ROOT}/skills/honest-status/scripts/status.mjs" --backlog` and show
   the headline.
5. Tell the human the next steps: write or review the stories, build, then `/shipwright-lite:qa`
   and `/shipwright-lite:status`.
