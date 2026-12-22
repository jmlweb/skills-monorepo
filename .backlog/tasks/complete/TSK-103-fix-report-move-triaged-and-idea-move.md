---
id: TSK-103
title: Fix: report-move triaged and idea-move approved succeed without --task-id
status: complete
priority: P3
tags: [flowstate, cli]
created: 2026-12-07
source: report/RPT-049
depends-on: []
started: 2026-12-22
completed: 2026-12-22
---

# Fix: report-move triaged and idea-move approved succeed without --task-id

## Description

From RPT-049. `plugins/flowstate/src/bin/flowstate.ts:735` (report-move) and `:685` (idea-move) accept `--status triaged` / `--status approved` with no `--task-id`. The entity moves to `complete` with no task link. GLOSSARY.md:52 and `references/templates.md` define triage and approval as linking one task. The CLI cannot repair the entity afterwards, because both commands only find entities in `pending`.

Validate the status/task-id pair in the bin dispatch, next to `validateReportDecision` / `validateIdeaDecision`.

## Acceptance Criteria

- [x] report-move --status triaged without --task-id exits 1 with an actionable error and leaves the report in reports/pending
- [x] idea-move --status approved without --task-id exits 1 with an actionable error and leaves the idea in ideas/pending
- [x] --status discarded with --task-id is rejected for both commands
- [x] Usage strings and SKILL.md command table show when --task-id is required
- [x] Regression tests cover each case; pnpm test passes

## Notes

## Learnings

- LRN-078: Turbo fails with Exec format error when the pinned pnpm binary is an install placeholder
## Progress Log

- [2026-12-07] Created
- [2026-12-22] Started
- [2026-12-22] criterion 1 — evidence: vitest run flowstate.integration.test.ts (RPT-049 block) → report-move triaged without --task-id exits 1, file unchanged in reports/pending (2026-12-22)
- [2026-12-22] criterion 2 — evidence: vitest run flowstate.integration.test.ts (RPT-049 block) → idea-move approved without --task-id exits 1, file unchanged in ideas/pending (2026-12-22)
- [2026-12-22] criterion 3 — evidence: vitest run flowstate.integration.test.ts (RPT-049 block) → discarded with --task-id exits 1 for both commands, files stay pending (2026-12-22)
- [2026-12-22] criterion 4 — evidence: idea-move/report-move --help tests → pass; SKILL.md command table updated, lint-skills --strict → 0 errors, 0 warnings (2026-12-22)
- [2026-12-22] criterion 5 — evidence: turbo run build test test:scripts typecheck (the graph behind pnpm test) → 13/13 tasks, flowstate 569 passed (555 before) (2026-12-22)
- [2026-12-22] Completed