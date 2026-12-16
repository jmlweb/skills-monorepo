---
id: TSK-109
title: Fix: prune-tests coverage step crashes for node:test projects because the coverage directory is never created
status: pending
priority: P3
tags: [code-hygiene, prune-tests]
created: 2026-12-16
source: report/RPT-055
depends-on: []
---

# Fix: prune-tests coverage step crashes for node:test projects because the coverage directory is never created

## Description

See RPT-055. Node's `--test-reporter-destination` does not create parent directories, and step 4 of `/prune-tests` substitutes `{dir}` with `<scratch>/cov/<n>` without creating it, so every node:test coverage run fails with ENOENT.

## Acceptance Criteria

- [ ] /prune-tests step 4 creates each <scratch>/cov/<n> directory before running coverageCommand, or the node:test coverageCommand no longer needs a pre-existing directory
- [ ] A node:test project gets an lcov.info per test file and coverage-subsets runs on them
- [ ] A test or sandbox fixture covers the node:test coverage path

## Notes

## Learnings

## Progress Log

- [2026-12-16] Created