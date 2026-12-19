---
id: TSK-101
title: Fix: test-verify-rewrite cannot read a Jest summary that lists skipped or todo tests
status: complete
priority: P3
tags: []
created: 2026-12-04
source: report/RPT-046
depends-on: []
started: 2026-12-19
completed: 2026-12-19
---

# Fix: test-verify-rewrite cannot read a Jest summary that lists skipped or todo tests

## Description

`parsePassedCount` (`plugins/code-hygiene/src/core/test-output.ts:5`) only accepts an optional
`N failed, ` before `N passed` in Jest's summary. Jest prints failed, skipped, todo, passed,
total in that order, so any skipped or todo count makes the parser return null, and
`judge` (`test-verify-rewrite.ts:145`) fails the rewrite. See RPT-046 for the reproduction.

Allow any of the optional `N failed, `, `N skipped, `, `N todo, ` parts before `N passed`.

## Acceptance Criteria

- [x] parsePassedCount returns the passed count for Jest summaries with skipped and/or todo counts, e.g. "1 failed, 2 skipped, 1 todo, 3 passed, 7 total" gives 3 — evidence: pnpm vitest run src/core/test-output.test.ts → "1 failed, 2 skipped, 1 todo, 3 passed, 7 total" gives 3 (2026-12-19)
- [x] test-output.test.ts covers Jest summaries with skipped, todo, and failed+skipped+todo counts — evidence: new skipped, todo, failed+skipped+todo cases: 3 failed before fix, 9/9 pass after (2026-12-19)
- [x] Existing vitest, Jest and node:test cases still pass — evidence: pnpm test (code-hygiene) → 81 passed (2026-12-19)
- [x] dist/ rebuilt and committed — evidence: pnpm build → dist/core/test-output.js carries the new regex (2026-12-19)

## Notes

## Learnings

## Progress Log

- [2026-12-04] Created
- [2026-12-19] Started
- [2026-12-19] criterion 1 — evidence: pnpm vitest run src/core/test-output.test.ts → '1 failed, 2 skipped, 1 todo, 3 passed, 7 total' gives 3, 9/9 pass (2026-12-19)
- [2026-12-19] criterion 2 — evidence: new skipped, todo and failed+skipped+todo cases failed before the fix (3 failed | 6 passed), pass after (2026-12-19)
- [2026-12-19] criterion 3 — evidence: pnpm test in plugins/code-hygiene → 81 passed (vitest, jest, node:test tap/spec cases included) (2026-12-19)
- [2026-12-19] criterion 4 — evidence: pnpm build in plugins/code-hygiene → dist/core/test-output.js updated with the new regex (2026-12-19)
- [2026-12-19] Completed