---
id: TSK-124
title: Fix: flowstate integration tests fail when the developer sets a documented FLOWSTATE_ variable
status: pending
priority: P4
tags: [flowstate, testing]
created: 2026-12-31
source: report/RPT-069
depends-on: []
---

# Fix: flowstate integration tests fail when the developer sets a documented FLOWSTATE_ variable

## Description

From RPT-069. `cleanEnv` in `plugins/flowstate/src/bin/flowstate.integration.test.ts:34` strips only `FLOWSTATE_BACKLOG_DIR`, so the other documented `FLOWSTATE_*` settings reach the spawned CLI and break the suite. Drop every inherited `FLOWSTATE_*` key there. See RPT-069 for the failing output.

## Acceptance Criteria

- [ ] The flowstate suite passes with FLOWSTATE_SHARED=off set in the environment
- [ ] The flowstate suite passes with FLOWSTATE_USAGE=off set in the environment
- [ ] The flowstate suite passes with FLOWSTATE_BACKEND=github set in the environment
- [ ] Tests that need one of these variables still set it explicitly

## Notes

## Learnings

## Progress Log

- [2026-12-31] Created