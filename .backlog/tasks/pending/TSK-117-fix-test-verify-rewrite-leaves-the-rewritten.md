---
id: TSK-117
title: Fix: test-verify-rewrite leaves the rewritten test on disk when it is killed
status: pending
priority: P3
tags: [code-hygiene, prune-tests]
created: 2026-12-25
source: report/RPT-062
depends-on: []
---

# Fix: test-verify-rewrite leaves the rewritten test on disk when it is killed

## Description

From RPT-062. `verifyRewrite` in `plugins/code-hygiene/src/commands/test-verify-rewrite.ts:173` overwrites the original test and restores it only in `finally` (line 211), which does not run when a signal ends the process. `runCommand` uses `spawnSync`, which blocks signal handlers until the child ends, so the fix has to handle that too. See RPT-062 for the reproduction.

## Acceptance Criteria

- [ ] SIGTERM or SIGINT during a rewrite run leaves the test file with its original content
- [ ] The process still ends with a non-zero exit after the signal
- [ ] A vitest case sends the signal to a spawned CLI during a rewrite run and checks the file content
- [ ] The comment above verifyRewrite and references/test-redundancy.md state what the restore covers
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-25] Created