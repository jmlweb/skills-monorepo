---
id: TSK-106
title: Fix: task-create --source and report-move/idea-move --task-id store links to entities that do not exist
status: pending
priority: P4
tags: [flowstate, cli, validation]
created: 2026-12-10
source: report/RPT-051
depends-on: []
---

# Fix: task-create --source and report-move/idea-move --task-id store links to entities that do not exist

## Description

From RPT-051. `task-create` stores `--source` verbatim (`plugins/flowstate/src/bin/flowstate.ts:478`), and `report-move` / `idea-move` check `--task-id` for format only (`flowstate.ts:736`, `:686`). A free-form source, or a well-formed ID of a task that does not exist, is written and the report or idea moves to `complete` for good.

Look the task up in every task folder (`BUCKETS.task`), not `BLOCKABLE_BUCKETS`: a linked task may already be complete.

Related: TSK-103 rejects a missing `--task-id`; this task rejects a dangling one. Implement them together or after TSK-103 to share the validation spot.

## Acceptance Criteria

- [ ] task-create --source accepts only manual, idea/PLN-<n> or report/RPT-<n> (digits per LRN-067) and exits 1 with an actionable error otherwise
- [ ] report-move --status triaged and idea-move --status approved exit 1 when --task-id names a task that does not exist, leaving the entity in pending
- [ ] GitHub mode resolves the task through the store and keeps the same behaviour
- [ ] Regression tests cover each RPT-051 reproduction; pnpm test passes
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-10] Created