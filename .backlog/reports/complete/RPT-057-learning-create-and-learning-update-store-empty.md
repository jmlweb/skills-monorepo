---
id: RPT-057
title: learning-create and learning-update store empty tags
type: bug
severity: low
status: triaged
created: 2026-12-19
triaged: 2026-12-19
task-id: TSK-112
---

## Observed

`learning-create` and `learning-update` split `--tags` on commas and trim each entry but never drop empty ones (`plugins/flowstate/src/bin/flowstate.ts:782` and `:874`). A stray or doubled comma writes an empty tag into the learning frontmatter. `task-update` already filters empties with `toList` (`plugins/flowstate/src/commands/task-update.ts:66-70`, added for RPT-034). TSK-091 tracks the same defect for `task-create` only (`flowstate.ts:511`); it does not cover learnings.

## Reproduction

In a fresh backlog (`flowstate setup`, `FLOWSTATE_USAGE=off`):

```
flowstate learning-create --title "Turbo exec format error in sandbox" --tags "turbo, ,build" --body "x"
# frontmatter: tags: [turbo, , build]
# learning-list --json true: "tags": ["turbo","","build"]

flowstate learning-update LRN-001 --tags "x,,y"
# frontmatter: tags: [x, , y]
```

## Expected

Empty entries are dropped (or rejected with exit 1), so `--tags "a, ,b"` and `--tags "a,"` store `[a, b]` and `[a]`, consistent with `task-update`.
