---
id: TSK-099
title: Fix: scan-secrets skips files whose type changed from symlink to regular file
status: complete
priority: P3
tags: [dev-workflow, security]
created: 2026-12-01
source: report/RPT-044
depends-on: []
started: 2026-12-16
completed: 2026-12-16
---

# Fix: scan-secrets skips files whose type changed from symlink to regular file

## Description

### Description

`plugins/dev-workflow/src/core/git.ts:18` filters every `git diff` behind `scan-secrets` with `--diff-filter=ACMR`, which drops git's `T` (type change) status. A tracked symlink replaced by a regular file holding a secret skips both the filename and the content check. Add `T` to the filter (`ACMRT`) and keep the `+++ b/<path>` header parsing intact. See RPT-044 for the reproduction.

## Acceptance Criteria

- [x] scan-secrets reports a secret in a staged path whose type changed from symlink to regular file (status T) and exits 1
- [x] scan-secrets --range <base>...HEAD reports the same secret when the type change is committed on the branch
- [x] a vitest case per path (staged and range) fails on --diff-filter=ACMR and passes after the fix

## Notes

## Learnings

- LRN-077: git reports symlink-to-file replacement as T, not M
## Progress Log

- [2026-12-01] Created
- [2026-12-16] Started
- [2026-12-16] criterion 1 — evidence: staged symlink→file (git diff --cached --name-status: T config.ts) with stripe key, node dist/bin/dev-workflow.js scan-secrets → finding reported, exit 1; vitest 'flags a secret in a staged symlink replaced by a regular file' passes (2026-12-16)
- [2026-12-16] criterion 2 — evidence: same change committed on branch, node dist/bin/dev-workflow.js scan-secrets --range main...HEAD → exit 1; vitest 'flags a secret in a symlink replaced by a regular file across a range' passes (2026-12-16)
- [2026-12-16] criterion 3 — evidence: pnpm vitest run src/core/git.test.ts with --diff-filter=ACMR → 2 failed (getStagedFiles/getRangeFiles returned []); with ACMRT → 30 passed (2026-12-16)
- [2026-12-16] Completed