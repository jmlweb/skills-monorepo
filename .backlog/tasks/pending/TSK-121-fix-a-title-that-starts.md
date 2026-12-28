---
id: TSK-121
title: Fix: a title that starts with [ and ends with ] is read back as a list
status: pending
priority: P4
tags: [flowstate, frontmatter]
created: 2026-12-28
source: report/RPT-066
depends-on: []
---

# Fix: a title that starts with [ and ends with ] is read back as a list

## Description

From RPT-066. `parseValue` in `plugins/flowstate/src/core/frontmatter.ts:35` turns any `[...]` value into a list, whatever its key, so a bracketed title loses its outer brackets and its comma spacing when read. Parse lists only for the list fields. See RPT-066 for the reproduction.

## Acceptance Criteria

- [ ] A task titled [Bug] crash, on [x] reads back with that exact title in task-list and in tasks/index.md after index-rebuild
- [ ] tags and depends-on are still parsed as lists, and existing entity files read back unchanged
- [ ] Colocated vitest cases cover a bracketed title and a bracketed blocked-by reason
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-28] Created