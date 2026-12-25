---
id: TSK-118
title: Fix: read-only zones accept ./ and leading-slash globs that never match
status: pending
priority: P3
tags: [dev-workflow, read-only-zones]
created: 2026-12-25
source: report/RPT-063
depends-on: []
---

# Fix: read-only zones accept ./ and leading-slash globs that never match

## Description

From RPT-063. `parseZonesConfig` in `plugins/dev-workflow/src/core/read-only-zones.ts:100` accepts globs starting with `./` or `/`, but paths are matched relative to the root without a prefix, so those zones protect nothing and give no warning. Strip the prefix when the config is read. See RPT-063 for the reproduction.

## Acceptance Criteria

- [ ] Zones ./dist/** and /dist/** block an edit to dist/a.js with exit 2, as dist/** does
- [ ] The same zones still allow an edit outside dist/
- [ ] Colocated vitest cases cover both prefixes
- [ ] The Glob rules paragraph in plugins/dev-workflow/README.md mentions both prefixes
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-25] Created