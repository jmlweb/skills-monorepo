---
id: TSK-107
title: Fix: md-to-adf nests headings, rules, tables, checklists and blockquotes inside a blockquote
status: pending
priority: P3
tags: [atlassian-polish, md-to-adf, adf]
created: 2026-12-13
source: report/RPT-052
depends-on: []
---

# Fix: md-to-adf nests headings, rules, tables, checklists and blockquotes inside a blockquote

## Description

From RPT-052. `plugins/atlassian-polish/src/core/md-to-adf.ts:212` runs the full block parser on quoted lines and wraps every result in `blockquote`. ADF only allows paragraph, bulletList, orderedList, codeBlock, mediaGroup and mediaSingle there. A quoted heading, rule, table, checklist or nested quote becomes a schema-invalid document, and the exit code is 0. `references/atlassian-formats.md` promises exit 2 on input the converter cannot convert. See RPT-052 for the reproduction.

## Acceptance Criteria

- [ ] md-to-adf exits 2 with a line N: message, or emits a schema-valid fallback, when a blockquote holds a heading, rule, table, checklist or nested blockquote
- [ ] Every node md-to-adf emits inside a blockquote is a paragraph, bulletList, orderedList or codeBlock
- [ ] Colocated vitest cases cover each construct from RPT-052
- [ ] references/atlassian-formats.md documents the blockquote rule
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-13] Created