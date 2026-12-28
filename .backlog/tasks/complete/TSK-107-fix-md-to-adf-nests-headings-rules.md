---
id: TSK-107
title: Fix: md-to-adf nests headings, rules, tables, checklists and blockquotes inside a blockquote
status: complete
priority: P3
tags: [atlassian-polish, md-to-adf, adf]
created: 2026-12-13
source: report/RPT-052
depends-on: []
started: 2026-12-28
completed: 2026-12-28
---

# Fix: md-to-adf nests headings, rules, tables, checklists and blockquotes inside a blockquote

## Description

From RPT-052. `plugins/atlassian-polish/src/core/md-to-adf.ts:212` runs the full block parser on quoted lines and wraps every result in `blockquote`. ADF only allows paragraph, bulletList, orderedList, codeBlock, mediaGroup and mediaSingle there. A quoted heading, rule, table, checklist or nested quote becomes a schema-invalid document, and the exit code is 0. `references/atlassian-formats.md` promises exit 2 on input the converter cannot convert. See RPT-052 for the reproduction.

## Acceptance Criteria

- [x] md-to-adf exits 2 with a line N: message, or emits a schema-valid fallback, when a blockquote holds a heading, rule, table, checklist or nested blockquote
- [x] Every node md-to-adf emits inside a blockquote is a paragraph, bulletList, orderedList or codeBlock
- [x] Colocated vitest cases cover each construct from RPT-052
- [x] references/atlassian-formats.md documents the blockquote rule
- [x] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-13] Created
- [2026-12-28] Started
- [2026-12-28] criterion 1 — evidence: RPT-052 reproduction piped to the built md-to-adf → exit 2 with 'line 1: <construct> is not allowed inside a blockquote in ADF' for all 5 constructs (2026-12-28)
- [2026-12-28] criterion 2 — evidence: pnpm test → parseBlockquote allowlists its children; 'keeps paragraphs, lists and code blocks inside a blockquote' passes (2026-12-28)
- [2026-12-28] criterion 3 — evidence: pnpm vitest run src/core/md-to-adf.test.ts → 5 construct cases failed before the fix; pnpm test → 86 passed after it (2026-12-28)
- [2026-12-28] criterion 4 — evidence: git diff references/atlassian-formats.md → blockquote rule added to the md-to-adf section (2026-12-28)
- [2026-12-28] criterion 5 — evidence: pnpm build → dist/core/md-to-adf.js regenerated and included in the commit (2026-12-28)
- [2026-12-28] Completed