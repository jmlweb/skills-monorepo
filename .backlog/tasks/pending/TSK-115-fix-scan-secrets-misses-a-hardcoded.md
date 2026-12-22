---
id: TSK-115
title: Fix: scan-secrets misses a hardcoded password under a quoted key such as JSON
status: pending
priority: P3
tags: [dev-workflow, scan-secrets, security]
created: 2026-12-22
source: report/RPT-060
depends-on: []
---

# Fix: scan-secrets misses a hardcoded password under a quoted key such as JSON

## Description

From RPT-060. The "hardcoded password" regex in `plugins/dev-workflow/src/commands/scan-secrets.ts:62` needs `:` or `=` right after the key, so the closing quote in `"password": "..."` stops the match and a JSON config file passes with exit 0. Accept an optional closing quote after the key. See RPT-060 for the reproduction.

## Acceptance Criteria

- [ ] A password, passwd or pwd key in double or single quotes with a literal value of 6 or more characters is reported as hardcoded password
- [ ] Unquoted keys are still reported and an empty or shorter value is still ignored
- [ ] Colocated vitest cases cover a JSON line and a single-quoted key
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-22] Created