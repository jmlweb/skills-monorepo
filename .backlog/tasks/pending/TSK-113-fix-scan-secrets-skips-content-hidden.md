---
id: TSK-113
title: Fix: scan-secrets skips content hidden by gitattributes, textconv or diff.relative
status: pending
priority: P3
tags: [dev-workflow, scan-secrets, security]
created: 2026-12-22
source: report/RPT-058
depends-on: []
---

# Fix: scan-secrets skips content hidden by gitattributes, textconv or diff.relative

## Description

From RPT-058. `plugins/dev-workflow/src/core/git.ts:10-14` pins diff prefixes and `--no-ext-diff`, but a `-diff` attribute, a `textconv` driver or `diff.relative=true` still hides added lines from `scan-secrets`, which exits 0. Candidate flags, checked by hand: `--text`, `--no-textconv` and `--no-relative`. `--text` prints binary content, so check it against `MAX_BUFFER` (`git.ts:4`). See RPT-058 for the reproductions and LRN-048 for the settings already pinned.

## Acceptance Criteria

- [ ] A staged text file with a -diff attribute that holds a key is reported and exits 1, for staged and --range scans
- [ ] A diff.<driver>.textconv setting does not change the scanned text
- [ ] With diff.relative=true and a subdirectory as cwd, paths outside it are still scanned by name and by content
- [ ] A diff with a large binary file never exits 0 as clean because of a failed or truncated git call
- [ ] Colocated vitest cases with real git repositories cover each case from RPT-058
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-22] Created