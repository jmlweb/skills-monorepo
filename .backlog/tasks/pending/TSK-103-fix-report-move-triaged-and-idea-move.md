---
id: TSK-103
title: Fix: report-move triaged and idea-move approved succeed without --task-id
status: pending
priority: P3
tags: [flowstate, cli]
created: 2026-12-07
source: report/RPT-049
depends-on: []
---

# Fix: report-move triaged and idea-move approved succeed without --task-id

## Description

From RPT-049. `plugins/flowstate/src/bin/flowstate.ts:735` (report-move) and `:685` (idea-move) accept `--status triaged` / `--status approved` with no `--task-id`. The entity moves to `complete` with no task link. GLOSSARY.md:52 and `references/templates.md` define triage and approval as linking one task. The CLI cannot repair the entity afterwards, because both commands only find entities in `pending`.

Validate the status/task-id pair in the bin dispatch, next to `validateReportDecision` / `validateIdeaDecision`.

## Acceptance Criteria

- [ ] report-move --status triaged without --task-id exits 1 with an actionable error and leaves the report in reports/pending
- [ ] idea-move --status approved without --task-id exits 1 with an actionable error and leaves the idea in ideas/pending
- [ ] --status discarded with --task-id is rejected for both commands
- [ ] Usage strings and SKILL.md command table show when --task-id is required
- [ ] Regression tests cover each case; pnpm test passes

## Notes

## Learnings

## Progress Log

- [2026-12-07] Created