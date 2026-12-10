---
id: TSK-097
title: Fix: detect-scope suggests a file name as scope for files directly under apps/, packages/ or plugins/
status: complete
priority: P3
tags: []
created: 2026-11-28
source: report/RPT-042
depends-on: []
started: 2026-12-10
completed: 2026-12-10
---

# Fix: detect-scope suggests a file name as scope for files directly under apps/, packages/ or plugins/

## Description

`plugins/dev-workflow/src/commands/detect-scope.ts:54-55` treats `apps/README.md` as package `README.md`. Require `<workspace>/<package>/<file>` before deriving a scope. See RPT-042 for the reproduction.

## Acceptance Criteria

- [x] detectScopeFromFiles ignores paths with fewer than 3 segments under apps/, packages/ and plugins/ — evidence: pnpm vitest run src/commands/detect-scope.test.ts → 28 passed (2026-12-10)
- [x] A staged apps/README.md alone falls back to the branch scope — evidence: detectScope apps/README.md test → source branch (2026-12-10)
- [x] Unit test in detect-scope.test.ts covers a file directly under each workspace dir — evidence: it.each apps/packages/plugins test → pass (2026-12-10)
- [x] dist/ rebuilt and committed — evidence: npx tsc -p plugins/dev-workflow → dist/commands/detect-scope.js rebuilt (2026-12-10)

## Notes

## Learnings

- LRN-075: pnpm build via turbo can fail locally with Exec format error; build per plugin with tsc
## Progress Log

- [2026-11-28] Created
- [2026-12-10] Started
- [2026-12-10] criterion 1 — evidence: pnpm vitest run src/commands/detect-scope.test.ts → 28 passed; parts.length < 3 guard skips <workspace>/<file> paths (2026-12-10)
- [2026-12-10] criterion 2 — evidence: detectScope(['apps/README.md'], 'feature/auth-flow') test → source 'branch', scope 'auth' (failed before fix, passes after) (2026-12-10)
- [2026-12-10] criterion 3 — evidence: it.each over apps/packages/plugins README.md in detect-scope.test.ts → 3 failed before fix, pass after (2026-12-10)
- [2026-12-10] criterion 4 — evidence: npx tsc -p plugins/dev-workflow → dist/commands/detect-scope.js updated and staged (2026-12-10)
- [2026-12-10] Completed