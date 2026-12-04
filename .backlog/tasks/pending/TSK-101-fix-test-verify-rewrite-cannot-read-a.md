---
id: TSK-101
title: Fix: test-verify-rewrite cannot read a Jest summary that lists skipped or todo tests
status: pending
priority: P3
tags: []
created: 2026-12-04
source: report/RPT-046
depends-on: []
---

# Fix: test-verify-rewrite cannot read a Jest summary that lists skipped or todo tests

## Description

`parsePassedCount` (`plugins/code-hygiene/src/core/test-output.ts:5`) only accepts an optional
`N failed, ` before `N passed` in Jest's summary. Jest prints failed, skipped, todo, passed,
total in that order, so any skipped or todo count makes the parser return null, and
`judge` (`test-verify-rewrite.ts:145`) fails the rewrite. See RPT-046 for the reproduction.

Allow any of the optional `N failed, `, `N skipped, `, `N todo, ` parts before `N passed`.

## Acceptance Criteria

- [ ] parsePassedCount returns the passed count for Jest summaries with skipped and/or todo counts, e.g. "1 failed, 2 skipped, 1 todo, 3 passed, 7 total" gives 3
- [ ] test-output.test.ts covers Jest summaries with skipped, todo, and failed+skipped+todo counts
- [ ] Existing vitest, Jest and node:test cases still pass
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-04] Created