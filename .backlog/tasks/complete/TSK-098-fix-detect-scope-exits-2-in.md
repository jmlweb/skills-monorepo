---
id: TSK-098
title: Fix: detect-scope exits 2 in a repository with no commits yet
status: complete
priority: P3
tags: []
created: 2026-11-28
source: report/RPT-043
depends-on: []
started: 2026-12-13
completed: 2026-12-13
---

# Fix: detect-scope exits 2 in a repository with no commits yet

## Description

`plugins/dev-workflow/src/core/git.ts:86-88` uses `git rev-parse --abbrev-ref HEAD`, which fails before the first commit. Use `git symbolic-ref --short -q HEAD` (empty on detached HEAD) or handle the unborn case. See RPT-043 for the reproduction.

## Acceptance Criteria

- [x] getCurrentBranch returns the branch name on an unborn branch instead of throwing — evidence: vitest git.test.ts returns the unborn branch name → pass (2026-12-13)
- [x] detect-scope exits 0 with staged files in a repo with no commits — evidence: detect-scope --json true in fresh git init repo with staged file → suggested login, exit 0 (2026-12-13)
- [x] Test covers the unborn-branch case with a real temp repo — evidence: git.test.ts repository with no commits yet suite (mkdtemp repo) → fail before fix, pass after (2026-12-13)
- [x] Detached HEAD still yields an empty branch — evidence: git.test.ts returns an empty branch on a detached HEAD → pass (2026-12-13)
- [x] dist/ rebuilt and committed — evidence: npx tsc -p plugins/dev-workflow → dist/core/git.js rebuilt, dist diff gate clean (2026-12-13)

## Notes

## Learnings

- LRN-076: git symbolic-ref reads the branch on an unborn HEAD
## Progress Log

- [2026-11-28] Created
- [2026-12-13] Started
- [2026-12-13] criterion 1 — evidence: pnpm vitest run src/core/git.test.ts ('returns the unborn branch name') → 28 passed (2026-12-13)
- [2026-12-13] criterion 2 — evidence: git init + checkout -b feat/login + git add a; node plugins/dev-workflow/dist/bin/dev-workflow.js detect-scope --json true → suggested login, source branch, exit 0 (2026-12-13)
- [2026-12-13] criterion 3 — evidence: git.test.ts 'repository with no commits yet' suite uses a real mkdtemp repo, failed before the fix (2 failed) and passes after (2026-12-13)
- [2026-12-13] criterion 4 — evidence: git.test.ts 'returns an empty branch on a detached HEAD' → passed (2026-12-13)
- [2026-12-13] criterion 5 — evidence: npx tsc -p plugins/dev-workflow → plugins/dev-workflow/dist/core/git.js updated and staged in the commit (2026-12-13)
- [2026-12-13] Completed