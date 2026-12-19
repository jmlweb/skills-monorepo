---
id: RPT-056
title: session-start hook counts blocked tasks as active or pending
type: bug
severity: low
status: triaged
created: 2026-12-19
triaged: 2026-12-19
task-id: TSK-111
---

## Observed

The SessionStart hook counts every `*.md` file in `tasks/active/` as an active task and every file in `tasks/pending/` as a pending task (`plugins/flowstate/hooks/session-start.sh:53-54`). A blocked task is not a folder: it stays in `pending/` or `active/` with a `blocked-by` field (`plugins/flowstate/src/core/store.ts:9`, `:31`; `src/core/paths.ts:68`; LRN-040). The hook therefore reports blocked tasks as active or pending work.

## Reproduction

On this repository at commit ec4eaaf, with TSK-023 blocked in `.backlog/tasks/active/` (`status: blocked`, has `blocked-by`):

- SessionStart hook context: `1 active and 16 pending tasks, 0 reports awaiting triage, 67 active learnings`
- `node plugins/flowstate/dist/bin/flowstate.js stats`: `pending: 16`, `active: 0`, `blocked: 1`

The session is told there is active work when there is none. A blocked task in `pending/` inflates the pending count the same way (no pending task is blocked today, so that path was not observed).

## Coverage gap

`scripts/flowstate-hooks.test.mjs:160-178` only stages an unblocked active task, so no test pins the blocked case.

## Expected

The hook counts match `stats`: blocked tasks are excluded from active and pending and either stated separately or omitted.
