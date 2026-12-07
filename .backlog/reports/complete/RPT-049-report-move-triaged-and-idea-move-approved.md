---
id: RPT-049
title: report-move triaged and idea-move approved succeed without --task-id
type: bug
severity: medium
status: triaged
created: 2026-12-07
triaged: 2026-12-07
task-id: TSK-103
---

## Description

`plugins/flowstate/src/bin/flowstate.ts:735` (report-move) and `:685` (idea-move) treat `--task-id` as optional for every status. `report-move <id> --status triaged` with no `--task-id` exits 0. It moves the report to `reports/complete` with `status: triaged` and no `task-id` key. `idea-move <id> --status approved` does the same for ideas.

The docs define these statuses by their task link. GLOSSARY.md:52 says "A **report** is triaged into one **task** or discarded". `plugins/flowstate/references/templates.md:144` and `:96` say `task-id` is added when the report is converted or the idea approved. A triaged report with no task is a state the model forbids. The CLI cannot repair it either: `report-move` and `idea-move` only find entities in `pending` (`src/commands/report-move.ts:12`, `src/commands/idea-move.ts:12`). The link from the report or idea to its task is lost for good.

The reverse also passes: `--status discarded --task-id TSK-001` writes a task link onto a discarded report.

## Reproduction

```bash
cd "$(mktemp -d)"
F=/path/to/plugins/flowstate/dist/bin/flowstate.js
node $F setup
echo b | node $F report-create --title x --type bug --severity low --body -
node $F report-move RPT-001 --status triaged; echo "exit $?"     # exit 0
cat .backlog/reports/complete/RPT-001-x.md                       # status: triaged, no task-id
echo b | node $F idea-create --title i --complexity low --body -
node $F idea-move PLN-001 --status approved; echo "exit $?"      # exit 0, no task-id
```

## Expected

`--status triaged` (report-move) and `--status approved` (idea-move) without `--task-id` exit 1 with an actionable error and leave the entity in `pending`. `--status discarded` with `--task-id` is rejected the same way.

## Suggested Fix

Validate the status/task-id pair in the bin dispatch, next to `validateReportDecision` / `validateIdeaDecision`. Update the usage strings, which show `[--task-id <id>]` as optional for both statuses.
