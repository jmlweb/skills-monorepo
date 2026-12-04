---
id: TSK-092
title: Fix: task-unblock rewrites a complete task to status active inside tasks/complete
status: complete
priority: P3
tags: []
created: 2026-11-22
source: report/RPT-037
depends-on: []
started: 2026-12-04
completed: 2026-12-04
---

# Fix: task-unblock rewrites a complete task to status active inside tasks/complete

## Description

See RPT-037. `task-unblock.ts:12` searches `BUCKETS.task` (including complete) and `:23` restores a status without checking `blocked-by`. Unblocking a complete task writes `status: active` into `tasks/complete/`, which fails `pnpm backlog:check`. Restrict the lookup to `BLOCKABLE_BUCKETS` and reject tasks that are not blocked.

## Acceptance Criteria

- [x] task-unblock looks up tasks only in pending and active (BLOCKABLE_BUCKETS); a complete task yields EntityNotFoundError and an unchanged file
- [x] task-unblock on a task without blocked-by exits non-zero with an actionable error and appends no log line
- [x] Tests cover both cases with real temp dirs and assert file contents

## Notes

## Learnings

- LRN-074: Task state commands must share BLOCKABLE_BUCKETS, not BUCKETS.task
## Progress Log

- [2026-11-22] Created
- [2026-12-04] Started
- [2026-12-04] criterion 1 — evidence: pnpm vitest run src/commands/task-unblock.test.ts → 'rejects a complete task with EntityNotFoundError and leaves its file unchanged' passes; compiled CLI on a complete task → exit 1, 'Entity "TSK-001" not found in tasks/{pending,active}', file byte-identical (2026-12-04)
- [2026-12-04] criterion 2 — evidence: compiled CLI task-unblock on an unblocked pending task → exit 1, 'Task TSK-001 is not blocked (no blocked-by field); nothing to unblock.', no Unblocked line written (2026-12-04)
- [2026-12-04] criterion 3 — evidence: pnpm vitest run (flowstate) → 521 passed; two new mkdtemp tests compare file contents before/after (2026-12-04)
- [2026-12-04] Completed