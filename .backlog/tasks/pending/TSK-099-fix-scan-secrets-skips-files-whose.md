---
id: TSK-099
title: Fix: scan-secrets skips files whose type changed from symlink to regular file
status: pending
priority: P3
tags: [dev-workflow, security]
created: 2026-12-01
source: report/RPT-044
depends-on: []
---

# Fix: scan-secrets skips files whose type changed from symlink to regular file

## Description

### Description

`plugins/dev-workflow/src/core/git.ts:18` filters every `git diff` behind `scan-secrets` with `--diff-filter=ACMR`, which drops git's `T` (type change) status. A tracked symlink replaced by a regular file holding a secret skips both the filename and the content check. Add `T` to the filter (`ACMRT`) and keep the `+++ b/<path>` header parsing intact. See RPT-044 for the reproduction.

## Acceptance Criteria

- [ ] scan-secrets reports a secret in a staged path whose type changed from symlink to regular file (status T) and exits 1
- [ ] scan-secrets --range <base>...HEAD reports the same secret when the type change is committed on the branch
- [ ] a vitest case per path (staged and range) fails on --diff-filter=ACMR and passes after the fix

## Notes

## Learnings

## Progress Log

- [2026-12-01] Created