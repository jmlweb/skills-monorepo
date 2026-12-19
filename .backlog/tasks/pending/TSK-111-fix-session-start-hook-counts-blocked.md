---
id: TSK-111
title: Fix: session-start hook counts blocked tasks as active or pending
status: pending
priority: P4
tags: [flowstate, hooks]
created: 2026-12-19
source: report/RPT-056
depends-on: []
---

# Fix: session-start hook counts blocked tasks as active or pending

## Description

`plugins/flowstate/hooks/session-start.sh:53-54` counts every file in `tasks/active/` and `tasks/pending/`, but a blocked task stays in one of those folders with a `blocked-by` field (`src/core/store.ts:31`, LRN-040). On this repo the hook says "1 active" while `stats` says `active: 0`, `blocked: 1`. See RPT-056 for the reproduction.

## Acceptance Criteria

- [ ] session-start.sh excludes tasks whose frontmatter has a non-empty blocked-by from the active and pending counts
- [ ] The hook either states a separate blocked count or omits blocked tasks, and its counts match flowstate stats on the same backlog
- [ ] scripts/flowstate-hooks.test.mjs stages a blocked task in tasks/active and one in tasks/pending and asserts the counts

## Notes

## Learnings

## Progress Log

- [2026-12-19] Created