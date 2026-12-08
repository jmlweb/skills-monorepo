---
id: TSK-090
title: Fix: task-update --set accepts malformed keys that bypass the status and priority guards
status: complete
priority: P3
tags: [flowstate, cli, validation]
created: 2026-11-19
source: report/RPT-035
depends-on: []
started: 2026-12-01
completed: 2026-12-01
---

# Fix: task-update --set accepts malformed keys that bypass the status and priority guards

## Description

`task-update --set` uses the text before the first `=` as a frontmatter key with no validation (`src/bin/flowstate.ts:501-507`, `src/commands/task-update.ts:46-61`). A key containing `:` reads back as a different key, so `--set 'priority:P9=x'` stores `priority: P9: x` and `--set 'status:bogus=x'` sets status to `bogus: x`. Both bypass the guards. A pair without `=` is dropped silently with exit 0. See RPT-035 for the reproduction.

## Acceptance Criteria

- [x] task-update --set exits 1 and leaves the file untouched for a pair without = — evidence: integration test: task-update --set priority exits 1, file unchanged (2026-12-01)
- [x] task-update --set rejects keys that are not plain identifiers (empty, containing : or whitespace), so priority:P9=x and status:bogus=x no longer bypass the guards — evidence: integration tests: priority:P9=x and status:bogus=x exit 1 with Invalid --set key; unit tests reject empty, colon, whitespace keys (2026-12-01)
- [x] Colocated vitest cases reproduce each failure mode from RPT-035 and pass after the fix — evidence: vitest task-update + integration: 14 failed before fix, 112 passed after (2026-12-01)
- [x] dist/ rebuilt and committed — evidence: pnpm build regenerated dist/bin/flowstate.js and dist/commands/task-update.{js,d.ts} (2026-12-01)

## Notes

## Learnings

## Progress Log

- [2026-11-19] Created
- [2026-12-01] Started
- [2026-12-01] criterion 1 — evidence: pnpm vitest run src/bin/flowstate.integration.test.ts (task-update --set "priority" exits 1, file unchanged) → pass (2026-12-01)
- [2026-12-01] criterion 2 — evidence: integration cases priority:P9=x and status:bogus=x exit 1 with 'Invalid --set key', file unchanged; unit cases reject empty, colon and whitespace keys → pass (2026-12-01)
- [2026-12-01] criterion 3 — evidence: pnpm vitest run src/commands/task-update.test.ts src/bin/flowstate.integration.test.ts → 14 failed before fix, 112 passed after; flowstate suite 519 passed (2026-12-01)
- [2026-12-01] criterion 4 — evidence: pnpm build in plugins/flowstate → dist/bin/flowstate.js and dist/commands/task-update.{js,d.ts} regenerated and staged (2026-12-01)
- [2026-12-01] Completed