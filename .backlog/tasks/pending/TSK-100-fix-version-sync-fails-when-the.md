---
id: TSK-100
title: Fix: version-sync fails when the repository path contains a space
status: pending
priority: P4
tags: [scripts]
created: 2026-12-01
source: report/RPT-045
depends-on: []
---

# Fix: version-sync fails when the repository path contains a space

## Description

### Description

`scripts/version-sync.js:11` uses `new URL("..", import.meta.url).pathname`, which keeps percent-encoding (`my%20repo`), so the script exits 1 with ENOENT in any checkout whose path has a space. `pnpm bump` calls it at `scripts/bump-plugin.sh:38` after rewriting `package.json` and `plugin.json`, leaving the plugin half-bumped. See RPT-045 for the reproduction.

## Acceptance Criteria

- [ ] scripts/version-sync.js resolves the repo root with fileURLToPath instead of URL.pathname
- [ ] a node:test case runs version-sync.js from a copy whose directory name contains a space and asserts exit 0 and the synced marketplace.json

## Notes

## Learnings

## Progress Log

- [2026-12-01] Created