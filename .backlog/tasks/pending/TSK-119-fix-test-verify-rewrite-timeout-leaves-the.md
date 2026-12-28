---
id: TSK-119
title: Fix: test-verify-rewrite timeout leaves the test process running
status: pending
priority: P3
tags: [code-hygiene, prune-tests]
created: 2026-12-28
source: report/RPT-064
depends-on: []
---

# Fix: test-verify-rewrite timeout leaves the test process running

## Description

From RPT-064. `runCommand` in `plugins/code-hygiene/src/core/spawn.ts:26` sends SIGKILL to the direct child only, so the processes that `node --test`, `pnpm exec` or `npx` start survive a timeout. End the whole process tree when a run times out. TSK-117 changes how the same command handles signals, so read it before choosing the approach. See RPT-064 for the reproduction.

## Acceptance Criteria

- [ ] After a run times out, no process started by the test command is still alive when the next run starts or the CLI exits
- [ ] A timed-out run is still reported as a failed run, with timedOut true in the runCommand result
- [ ] A vitest case runs a command whose grandchild outlives the timeout and asserts that the grandchild is gone
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-28] Created