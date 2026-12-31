---
id: TSK-122
title: Fix: scan-secrets reads an added line that starts with ++ as a file header and skips secrets
status: pending
priority: P3
tags: [dev-workflow, scan-secrets, security]
created: 2026-12-31
source: report/RPT-067
depends-on: []
---

# Fix: scan-secrets reads an added line that starts with ++ as a file header and skips secrets

## Description

From RPT-067. `scanDiff` in `plugins/dev-workflow/src/commands/scan-secrets.ts:85` matches `+++ ` anywhere in the diff, so added content that starts with `++ ` is taken for a file header: the line is not scanned, and `++ /dev/null` hides the rest of the file. Recognise headers only between `diff --git` and the first `@@` of each file. See RPT-067 for the reproduction.

## Acceptance Criteria

- [ ] A secret on an added line that starts with ++ is reported with exit 1
- [ ] An added line ++ /dev/null does not stop the scan of the lines after it
- [ ] Findings after an added line that starts with ++ keep the real file name and line number
- [ ] Real file headers still resolve for quoted, spaced and renamed paths, and a removed line that starts with -- is still ignored
- [ ] Colocated vitest cases cover these inputs
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-31] Created