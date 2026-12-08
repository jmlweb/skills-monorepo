---
id: TSK-104
title: Fix: lossy-scan treats hardBreak as safe but md-to-adf never emits one
status: pending
priority: P3
tags: [atlassian-polish, adf]
created: 2026-12-07
source: report/RPT-048
depends-on: []
---

# Fix: lossy-scan treats hardBreak as safe but md-to-adf never emits one

## Description

From RPT-048. `plugins/atlassian-polish/src/core/lossy-scan.ts:19-23` lists `hardBreak` as a node md-to-adf can produce, but `src/core/md-to-adf.ts:229` joins paragraph lines with a space and never emits `hardBreak`. A Jira description with in-paragraph line breaks passes `lossy-scan --adf` (exit 0), and the rewrite then flattens it.

Fix it on the md-to-adf side by emitting `hardBreak` for CommonMark hard breaks (two trailing spaces or a trailing backslash). That makes the `ADF_SAFE` entry true.

## Acceptance Criteria

- [ ] md-to-adf turns a line ending in two spaces into a hardBreak node inside the paragraph
- [ ] md-to-adf turns a line ending in a backslash into a hardBreak node and drops the backslash
- [ ] lossy-scan --adf on a paragraph with a hardBreak reports no loss only because md-to-adf re-creates it (ADF_SAFE stays true)
- [ ] Regression tests cover both hard-break forms; pnpm test passes and dist is rebuilt

## Notes

## Learnings

## Progress Log

- [2026-12-07] Created