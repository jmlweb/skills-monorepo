---
id: RPT-053
title: task-update --set depends-on stores non-ID values and self-references
type: bug
severity: low
status: triaged
created: 2026-12-13
triaged: 2026-12-13
task-id: TSK-108
---

## What happens

`task-update --set depends-on=<list>` splits the value on commas and writes it to frontmatter without checking the entries. Values that are not task IDs (`garbage`, `TSK-1`) are stored and exit is 0. A task can also be made to depend on itself. The next-task skill labels a task Blocked while any `depends-on` entry is not a complete task (`plugins/flowstate/skills/next-task/SKILL.md:46`). A task with one of these entries therefore stays Blocked forever.

TSK-091 (from RPT-036) fixes the same gap in `task-create --depends-on` only; its criteria name `task-create`. This report covers the sibling write path in `task-update`, which TSK-091 does not cover.

## Where

`plugins/flowstate/src/commands/task-update.ts:112`: `fm[key] = LIST_FIELDS.has(key) ? toList(value) : value;`. The validation loop at `:85-100` checks `priority` and `title` but not `depends-on`.

## Reproduction

```bash
cd "$(mktemp -d)" && git init -q
F=<repo>/plugins/flowstate/dist/bin/flowstate.js
node $F setup >/dev/null
node $F task-create --title "A" --priority P2 >/dev/null
node $F task-update TSK-001 --set depends-on=garbage,TSK-1; echo rc=$?
grep depends-on .backlog/tasks/pending/TSK-001-a.md
```

Observed:

```
path: /tmp/…/.backlog/tasks/pending/TSK-001-a.md
rc=0
depends-on: [garbage, TSK-1]
```

Expected: exit 1 that names each entry that is not a task ID (`TSK-\d{3,}`) and rejects the task's own ID, using the same rule TSK-091 adds to task-create.
