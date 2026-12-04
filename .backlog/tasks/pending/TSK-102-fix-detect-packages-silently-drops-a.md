---
id: TSK-102
title: Fix: detect-packages silently drops a package whose package.json is malformed
status: pending
priority: P4
tags: []
created: 2026-12-04
source: report/RPT-047
depends-on: []
---

# Fix: detect-packages silently drops a package whose package.json is malformed

## Description

`readPackageInfo` (`plugins/dev-workflow/src/core/packages.ts:32`) returns null from a bare
`catch`, so a `package.json` with a syntax error is treated like no package at all.
`detect-packages` then prints an empty list with exit 0 and the `changeset` skill stops with
"nothing to version". See RPT-047 for the reproduction. Follow LRN-001: only "does not exist"
(or a package.json without a name) counts as "not a package"; any other failure surfaces as an error.

## Acceptance Criteria

- [ ] readPackageInfo returns null when package.json is absent (ENOENT/ENOTDIR) or has no name; any other read error or a JSON parse error throws
- [ ] An unreadable or unparsable package.json makes detect-packages exit 2 with an error naming the file
- [ ] A test covers the malformed package.json case with a real temp dir
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-04] Created