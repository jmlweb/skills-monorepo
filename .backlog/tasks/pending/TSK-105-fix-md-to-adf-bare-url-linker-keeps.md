---
id: TSK-105
title: Fix: md-to-adf bare-URL linker keeps autolink angle brackets and cuts URLs at a closing parenthesis
status: pending
priority: P4
tags: [atlassian-polish, md-to-adf]
created: 2026-12-10
source: report/RPT-050
depends-on: []
---

# Fix: md-to-adf bare-URL linker keeps autolink angle brackets and cuts URLs at a closing parenthesis

## Description

From RPT-050. The bare-URL branch in `plugins/atlassian-polish/src/core/md-to-adf.ts:615-621` leaves the `<` and `>` of a CommonMark autolink as text, and its trailing-punctuation strip drops a `)` that closes a `(` inside the URL. Both cases exit 0 and write broken links to Jira.

Add an autolink branch for `<scheme://…>` before the bare-URL branch. Strip a trailing `)` only while the URL holds more `)` than `(`.

## Acceptance Criteria

- [ ] md-to-adf turns <https://x.com/docs> into a link with no literal < or > text around it
- [ ] A bare URL ending in a balanced parenthesis such as https://en.wikipedia.org/wiki/Foo_(bar) keeps the ) in its href, while (see https://x.com) still drops the trailing )
- [ ] Colocated vitest cases in src/core/md-to-adf.test.ts cover both RPT-050 inputs; pnpm test passes
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-10] Created