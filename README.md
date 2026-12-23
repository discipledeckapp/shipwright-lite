# Shipwright Lite

**An honest status page for Claude Code projects.** Ask a coding agent if a feature works and it
will say yes. Shipwright Lite doesn't ask: your project becomes a list of numbered acceptance
criteria, and a criterion counts as done only when an independent QA agent has passed it and
cited the test.

An example of the status page headline:

```
Done (QA pass)            41.2% (14 of 34 ACs)   [############------------------]
Incl. built, awaiting QA  64.7% (22 of 34)       [###################-----------]
P0 done (QA pass)         55.0% (11 of 20)       [################--------------]
In progress: 3 · Blocked: 1 · QA fails open: 2 · Needs re-verification: 1
```

## What you get

- **`/shipwright-lite:init`** sets up a user stories file with numbered acceptance criteria, plus
  the status and QA files.
- **A `qa` agent** that runs your test suite first, then judges each criterion against its text.
  Every pass needs evidence; every fail needs a repro, a severity and a false-positive check. It
  never edits product code.
- **`/shipwright-lite:qa`** runs it and refreshes the status page.
- **`/shipwright-lite:status`** shows done % (QA passed), built %, P0 %, the current sprint, open
  fails, blockers and what's waiting on you. If a criterion's text changes after QA passed it, it
  is flagged for re-verification.

The status engine is a single dependency-free Node script (Node 18+). It works with any language
or framework Claude Code can work in.

## Install

```
/plugin marketplace add discipledeckapp/shipwright-lite
/plugin install shipwright-lite@shipwright-lite
```

Then, in any repo: `/shipwright-lite:init`.

A Markdown-only edition, for the Claude plugin directory, lives in `directory/shipwright-lite/`: Claude works out the status page from written rules instead of running the script.

## Want the whole team?

Shipwright Lite is the free core of **[Shipwright](https://growthfigures.com/shipwright)**, which
adds:

- developer, UX designer and Scrum Master agents, each owning its own files;
- a delivery loop that runs build → UX review → QA → fix → close the sprint → ship → next sprint
  without a prompt at every step;
- `/shipwright:kickoff` to write the spec and user stories for a new idea or an existing codebase;
- parallel developer agents in their own git worktrees;
- learning mode (for founders learning a new industry as they build) and autonomous mode (the loop
  keeps going while you're away, and logs every decision for review).

It comes from Growth Figures, a software studio that built the workflow to ship its own products.
[Get Shipwright from $5](https://growthfigures.com/shipwright).

## Development

`npm test` runs the status engine's tests.

## Licence

MIT. Copyright (c) 2026 Growth Figures Limited.
