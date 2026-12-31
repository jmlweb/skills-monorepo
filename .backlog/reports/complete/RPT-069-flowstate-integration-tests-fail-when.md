---
id: RPT-069
title: flowstate integration tests fail when the developer sets a documented FLOWSTATE_ variable
type: bug
severity: low
status: triaged
created: 2026-12-31
triaged: 2026-12-31
task-id: TSK-124
---

## Observed

`cleanEnv` in `plugins/flowstate/src/bin/flowstate.integration.test.ts:34-37` removes only `FLOWSTATE_BACKLOG_DIR` from the environment it hands to the CLI. The other variables the README tells users to set leak into the tests: `FLOWSTATE_SHARED=off` (README.md:184), `FLOWSTATE_USAGE=off` (README.md:196) and `FLOWSTATE_BACKEND=github` (README.md:491). `pnpm test` then fails on a clean checkout with no code change.

## Reproduction

From `plugins/flowstate`, after `pnpm build`:

```text
FLOWSTATE_SHARED=off pnpm test
  Tests  6 failed | 563 passed (569)
  all six in "shared learnings across backlogs", e.g.
  × registers the backlog on setup
    ENOENT: ... open '/tmp/flowstate-shared-.../config/flowstate/backlogs'

FLOWSTATE_USAGE=off pnpm vitest run src/bin
  Tests  1 failed | 101 passed (102)
  × learning-usage counts searches and matches, but not --similar-to probes

FLOWSTATE_BACKEND=github pnpm vitest run src/bin
  × setup creates .backlog structure
  × full task lifecycle: create -> start -> complete
  ... and more
```

With `FLOWSTATE_SHARED` unset, all 95 tests in the file pass. Observed on main at 55a54f2.

## Expected

The suite gives the same result whatever `FLOWSTATE_*` variables the developer has set.

## Suggested Fix

Drop every inherited `FLOWSTATE_*` key in `cleanEnv` and let each test add the ones it needs through `extra`.
