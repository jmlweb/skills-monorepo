---
id: TSK-093
title: Fix: backlog:check rejects a blocked task in tasks/pending, which task-block writes by design
status: complete
priority: P3
tags: []
created: 2026-11-22
source: report/RPT-039
depends-on: []
started: 2026-12-07
completed: 2026-12-07
---

# Fix: backlog:check rejects a blocked task in tasks/pending, which task-block writes by design

## Description

See RPT-039. Since TSK-073 the CLI keeps a blocked pending task in `tasks/pending/` with `status: blocked`, but `scripts/check-backlog-integrity.mjs:24` only allows `pending` there, so the CI gate fails on a CLI-blessed state.

## Acceptance Criteria

- [x] FOLDER_STATUSES in scripts/check-backlog-integrity.mjs allows blocked in tasks/pending, matching taskStatusOf
- [x] The stale comment claiming blocked tasks live only under tasks/active is corrected
- [x] scripts/check-backlog-integrity.test.mjs covers a blocked task in tasks/pending passing the status check

## Notes

## Learnings

## Progress Log

- [2026-11-22] Created
- [2026-12-07] Started
- [2026-12-07] criterion 1 — evidence: FOLDER_STATUSES["tasks/pending"] is now ["pending", "blocked"]; node --test scripts/check-backlog-integrity.test.mjs → 9 pass, 0 fail (2026-12-07)
- [2026-12-07] criterion 2 — evidence: comment above FOLDER_STATUSES now says a blocked task stays in tasks/pending or tasks/active, mirroring taskStatusOf (2026-12-07)
- [2026-12-07] criterion 3 — evidence: new test 'accepts blocked tasks under tasks/pending, where task-block leaves them' failed before the fix (status "blocked" does not belong in tasks/pending/) and passes after (2026-12-07)
- [2026-12-07] Completed