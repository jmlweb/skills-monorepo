---
id: TSK-120
title: Fix: learning-move and learning-update act on the wrong learning for a malformed ID
status: pending
priority: P3
tags: [flowstate, cli, validation]
created: 2026-12-28
source: report/RPT-065
depends-on: []
---

# Fix: learning-move and learning-update act on the wrong learning for a malformed ID

## Description

From RPT-065. `normalizeIdInput` in `plugins/flowstate/src/core/id.ts:28` uses `parseInt`, which drops everything after the first non-digit, so a malformed ID resolves to another learning and the command exits 0. Match the whole input before parsing it. See RPT-065 for the reproduction.

## Acceptance Criteria

- [ ] learning-move, learning-update and learning-compress exit 1 naming the input for 1,2, LRN-002x and 3.9, and no file changes
- [ ] Plain digits, LRN-<digits> and lrn-<digits> still resolve, including IDs with more than three digits
- [ ] Colocated vitest cases cover the malformed inputs and the accepted forms
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-28] Created