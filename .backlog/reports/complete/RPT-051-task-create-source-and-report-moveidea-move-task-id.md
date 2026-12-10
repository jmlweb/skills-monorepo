---
id: RPT-051
title: task-create --source and report-move/idea-move --task-id store links to entities that do not exist
type: bug
severity: low
status: triaged
created: 2026-12-10
triaged: 2026-12-10
task-id: TSK-106
---

## Description

The CLI writes cross-entity links without checking them, so the report → task and idea → task links that GLOSSARY.md:51-52 defines can point at nothing.

1. `task-create --source` is stored verbatim (`plugins/flowstate/src/bin/flowstate.ts:478`, `source: flags["source"] ?? "manual"`). `references/templates.md:19` allows only `manual`, `idea/PLN-XXX` or `report/RPT-XXX`, but any string passes, and so does a well-formed ID of a report or idea that does not exist.
2. `report-move --task-id` (`flowstate.ts:736`) and `idea-move --task-id` (`flowstate.ts:686`) pass the value through `validateTaskId`, which checks only the format. A task ID that does not exist is written to the frontmatter, and the entity moves to `complete`. The CLI cannot fix it afterwards: both commands only find entities in `pending` (`src/commands/report-move.ts:12`, `src/commands/idea-move.ts:12`).

TSK-103 covers a *missing* `--task-id`. This report covers a *present but dangling* one, plus the free-form `--source`. RPT-036 left existence checks optional for `--depends-on` only.

## Reproduction

```bash
cd "$(mktemp -d)" && git init -q
F=/path/to/plugins/flowstate/dist/bin/flowstate.js
export FLOWSTATE_SHARED=off
node $F setup
node $F task-create --title T --priority P3 --source "garbage value" --criteria '["a"]'; echo "exit $?"   # exit 0, source: garbage value
node $F task-create --title U --priority P3 --source report/RPT-777 --criteria '["a"]'; echo "exit $?"   # exit 0, RPT-777 does not exist
echo b | node $F idea-create --title I --complexity low --body -
node $F idea-move PLN-001 --status approved --task-id TSK-999; echo "exit $?"                              # exit 0, task-id: TSK-999
echo b | node $F report-create --title R --type bug --severity low --body -
node $F report-move RPT-001 --status triaged --task-id TSK-999; echo "exit $?"                            # exit 0, task-id: TSK-999
```

Observed on main at d809e82: every command exits 0 and writes the dangling value.

## Expected

- `task-create --source` accepts only `manual`, `idea/PLN-\d{3,}` or `report/RPT-\d{3,}`, and exits 1 with an actionable error otherwise.
- `report-move --status triaged` and `idea-move --status approved` exit 1 when `--task-id` names a task that does not exist, and leave the entity in `pending`.

## Suggested Fix

Validate `--source` format in the bin next to `validateTaskId`. For existence, look the task up through the store in every task folder (`store.find("task", id, BUCKETS.task)` from `src/core/store.ts`) before moving the report or idea; a linked task may already be active or complete.
