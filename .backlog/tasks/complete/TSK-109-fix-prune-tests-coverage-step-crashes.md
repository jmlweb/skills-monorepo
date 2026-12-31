---
id: TSK-109
title: Fix: prune-tests coverage step crashes for node:test projects because the coverage directory is never created
status: complete
priority: P3
tags: [code-hygiene, prune-tests]
created: 2026-12-16
source: report/RPT-055
depends-on: []
started: 2026-12-31
completed: 2026-12-31
---

# Fix: prune-tests coverage step crashes for node:test projects because the coverage directory is never created

## Description

See RPT-055. Node's `--test-reporter-destination` does not create parent directories, and step 4 of `/prune-tests` substitutes `{dir}` with `<scratch>/cov/<n>` without creating it, so every node:test coverage run fails with ENOENT.

## Acceptance Criteria

- [x] /prune-tests step 4 creates each <scratch>/cov/<n> directory before running coverageCommand, or the node:test coverageCommand no longer needs a pre-existing directory
- [x] A node:test project gets an lcov.info per test file and coverage-subsets runs on them
- [x] A test or sandbox fixture covers the node:test coverage path

## Notes

## Learnings

- LRN-080: Node 22 lcov coverage includes the test file itself, so coverage-subsets finds no subsets
- LRN-081: FLOWSTATE_SHARED=off in the shell fails six flowstate integration tests
## Progress Log

- [2026-12-16] Created
- [2026-12-31] Started
- [2026-12-31] criterion 1 — evidence: node --test scripts/sandbox-prune-tests.test.mjs → fails with "step 4 must create <scratch>/cov/<n>" on the old SKILL.md, 6 pass with the mkdir step (2026-12-31)
- [2026-12-31] criterion 2 — evidence: node --test scripts/sandbox-prune-tests.test.mjs → lcov.info written for all 3 fixture test files and coverage-subsets reports units 3, skipped 0, on Node 22.22.3, 24.24.0 and 25.8.0; the planted subset is found on 24 and 25 only (2026-12-31)
- [2026-12-31] criterion 3 — evidence: pnpm test (FLOWSTATE_SHARED unset) → exit 0, includes the new node:test coverage case in scripts/sandbox-prune-tests.test.mjs (2026-12-31)
- [2026-12-31] Completed