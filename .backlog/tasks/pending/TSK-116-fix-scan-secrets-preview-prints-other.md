---
id: TSK-116
title: Fix: scan-secrets preview prints other secrets on the same line in clear
status: pending
priority: P3
tags: [dev-workflow, scan-secrets, security]
created: 2026-12-25
source: report/RPT-061
depends-on: []
---

# Fix: scan-secrets preview prints other secrets on the same line in clear

## Description

From RPT-061. `redact` in `plugins/dev-workflow/src/commands/scan-secrets.ts:170` masks one match, so any other secret on the line reaches the preview unmasked. Mask every match of every content pattern on the line before building the preview. See RPT-061 for the reproduction.

## Acceptance Criteria

- [ ] A line with two values matched by the same pattern shows neither value in any preview
- [ ] A line matched by two different patterns shows neither value in any preview
- [ ] Single-secret previews keep their current masked form
- [ ] Colocated vitest cases cover both two-secret lines
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-25] Created