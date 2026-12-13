---
id: TSK-108
title: Fix: task-update --set depends-on stores non-ID values and self-references
status: pending
priority: P4
tags: [flowstate, cli, validation]
created: 2026-12-13
source: report/RPT-053
depends-on: []
---

# Fix: task-update --set depends-on stores non-ID values and self-references

## Description

From RPT-053. `plugins/flowstate/src/commands/task-update.ts:112` writes `--set depends-on` through `toList` with no ID check; the validation loop at `:85-100` covers only `priority` and `title`. `garbage`, `TSK-1` and the task's own ID are stored with exit 0, and next-task then keeps the task Blocked forever. TSK-091 fixes the same gap in task-create only; reuse its validator here. See RPT-053 for the reproduction.

## Acceptance Criteria

- [ ] task-update --set depends-on exits 1 naming any entry that is not a task ID (TSK-\d{3,})
- [ ] task-update --set depends-on exits 1 when an entry is the task own ID
- [ ] task-update and task-create share one depends-on validation (see TSK-091)
- [ ] Colocated vitest cases cover the inputs from RPT-053
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-13] Created