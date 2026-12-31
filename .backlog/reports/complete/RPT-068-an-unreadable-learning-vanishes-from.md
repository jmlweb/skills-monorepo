---
id: RPT-068
title: an unreadable learning vanishes from search, list and the rebuilt index with exit 0
type: bug
severity: medium
status: triaged
created: 2026-12-31
triaged: 2026-12-31
task-id: TSK-123
---

## Observed

Four bare `catch` blocks hide a learning whose file cannot be read or parsed:

- `plugins/flowstate/src/commands/learning-search.ts:111`
- `plugins/flowstate/src/commands/learning-list.ts:64` (also feeds `learning-match`, `learning-usage` and the duplicate check in `learning-create`)
- `plugins/flowstate/src/commands/index-rebuild.ts:167`, which drops the row from the committed `learnings/index.md`
- `plugins/flowstate/src/commands/index-rebuild.ts:127`, which returns without rebuilding when the directory cannot be read

No command prints a warning. AGENTS.md requires functions that return collections to tell "empty" from "lookup failed" (LRN-001); that rule was applied to `listFiles` and `listLearningFiles`, but not here.

## Reproduction

In a scratch backlog, create one learning titled "Redis eviction policy surprise", then put a leftover merge-conflict marker (`<<<<<<< HEAD`) on the first line of its `index.md`:

```text
learning-search --query redis --json true                      -> []            exit 0
learning-create --title "Redis eviction policy surprise" ...   -> id: LRN-002   exit 0 (duplicate check bypassed)
index-rebuild                                                  -> rebuilt: all  exit 0, LRN-001 row gone from learnings/index.md
```

Converting the file to CRLF line endings has the same effect on search, list and index-rebuild, because the first line is then `---\r`. `stats` still counts the file, and `learning-update LRN-001` does fail: `Missing frontmatter opening delimiter`, exit 1. Observed on main at 55a54f2.

## Expected

A learning that exists but cannot be read is never dropped silently: the user sees which file is broken, and `index-rebuild` does not remove its row while exiting 0.

## Suggested Fix

Fail `index-rebuild` with an error naming the file. In search and list, keep the readable results and warn on stderr with the path, so one broken file in a shared backlog does not block the search.
