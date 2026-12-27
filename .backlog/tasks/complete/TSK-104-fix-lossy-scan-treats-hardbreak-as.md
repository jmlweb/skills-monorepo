---
id: TSK-104
title: Fix: lossy-scan treats hardBreak as safe but md-to-adf never emits one
status: complete
priority: P3
tags: [atlassian-polish, adf]
created: 2026-12-07
source: report/RPT-048
depends-on: []
started: 2026-12-25
completed: 2026-12-25
---

# Fix: lossy-scan treats hardBreak as safe but md-to-adf never emits one

## Description

From RPT-048. `plugins/atlassian-polish/src/core/lossy-scan.ts:19-23` lists `hardBreak` as a node md-to-adf can produce, but `src/core/md-to-adf.ts:229` joins paragraph lines with a space and never emits `hardBreak`. A Jira description with in-paragraph line breaks passes `lossy-scan --adf` (exit 0), and the rewrite then flattens it.

Fix it on the md-to-adf side by emitting `hardBreak` for CommonMark hard breaks (two trailing spaces or a trailing backslash). That makes the `ADF_SAFE` entry true.

## Acceptance Criteria

- [x] md-to-adf turns a line ending in two spaces into a hardBreak node inside the paragraph — evidence: vitest: turns two trailing spaces into a hardBreak → pass (2026-12-25)
- [x] md-to-adf turns a line ending in a backslash into a hardBreak node and drops the backslash — evidence: vitest: turns a trailing backslash into a hardBreak → pass (2026-12-25)
- [x] lossy-scan --adf on a paragraph with a hardBreak reports no loss only because md-to-adf re-creates it (ADF_SAFE stays true) — evidence: vitest: treats hardBreak as safe because md-to-adf re-creates it → pass; compiled CLI output scanned → blocking 0 (2026-12-25)
- [x] Regression tests cover both hard-break forms; pnpm test passes and dist is rebuilt — evidence: pnpm build, pnpm typecheck, pnpm test → exit 0; dist rebuilt (2026-12-25)

## Notes

## Learnings

- LRN-079: md-to-adf must carry hard-break markers into parseInline, not resolve them when joining lines
## Progress Log

- [2026-12-07] Created
- [2026-12-25] Started
- [2026-12-25] criterion 1 — evidence: pnpm vitest run (plugins/atlassian-polish) → 79 passed, 10 of them failing before the fix (2026-12-25); 'turns two trailing spaces into a hardBreak inside the paragraph'
- [2026-12-25] criterion 2 — evidence: pnpm vitest run (plugins/atlassian-polish) → 79 passed, 10 of them failing before the fix (2026-12-25); 'turns a trailing backslash into a hardBreak inside the paragraph'
- [2026-12-25] criterion 3 — evidence: pnpm vitest run (plugins/atlassian-polish) → 79 passed, 10 of them failing before the fix (2026-12-25); 'treats hardBreak as safe because md-to-adf re-creates it' for both forms; compiled md-to-adf output piped to lossy-scan --adf → blocking 0, exit 0
- [2026-12-25] criterion 4 — evidence: pnpm build, pnpm typecheck, pnpm test, pnpm lint:skills → exit 0; dist/core/md-to-adf.js rebuilt (2026-12-25)
- [2026-12-25] Completed