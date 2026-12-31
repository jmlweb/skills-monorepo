---
id: TSK-123
title: Fix: an unreadable learning vanishes from search, list and the rebuilt index with exit 0
status: pending
priority: P3
tags: [flowstate, cli, error-handling]
created: 2026-12-31
source: report/RPT-068
depends-on: []
---

# Fix: an unreadable learning vanishes from search, list and the rebuilt index with exit 0

## Description

From RPT-068. Bare `catch` blocks in `plugins/flowstate/src/commands/learning-search.ts:111`, `learning-list.ts:64` and `index-rebuild.ts:127,167` drop a learning that cannot be read or parsed, with no warning and exit 0. The index loses its row and the duplicate check in `learning-create` misses it. This breaks the LRN-001 rule in AGENTS.md. See RPT-068 for the reproduction.

## Acceptance Criteria

- [ ] index-rebuild exits non-zero naming the file when a learning cannot be parsed, and leaves learnings/index.md unchanged
- [ ] index-rebuild fails instead of returning silently when the learnings directory cannot be read
- [ ] learning-search and learning-list return the readable learnings and warn on stderr with the path of each unreadable one
- [ ] learning-create does not silently skip an unreadable learning in its duplicate check
- [ ] --json true output on stdout stays valid JSON when a warning is printed
- [ ] Colocated vitest cases cover a missing opening delimiter and a CRLF file
- [ ] dist/ rebuilt and committed

## Notes

## Learnings

## Progress Log

- [2026-12-31] Created