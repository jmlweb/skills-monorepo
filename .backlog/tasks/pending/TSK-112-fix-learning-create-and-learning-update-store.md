---
id: TSK-112
title: Fix: learning-create and learning-update store empty tags
status: pending
priority: P4
tags: [flowstate, cli, validation]
created: 2026-12-19
source: report/RPT-057
depends-on: []
---

# Fix: learning-create and learning-update store empty tags

## Description

`plugins/flowstate/src/bin/flowstate.ts:782` (learning-create) and `:874` (learning-update) split `--tags` on commas without dropping empty items, so `--tags "turbo, ,build"` writes `tags: [turbo, , build]`. `task-update` already filters them (`src/commands/task-update.ts:66-70`). Sibling of TSK-091, which covers task-create only. See RPT-057 for the reproduction.

## Acceptance Criteria

- [ ] learning-create --tags drops empty entries, so "a, ,b" stores [a, b]
- [ ] learning-update --tags drops empty entries the same way
- [ ] Both reuse one shared splitter with task-update toList instead of a third copy
- [ ] Colocated vitest cases cover both inputs from RPT-057
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-19] Created