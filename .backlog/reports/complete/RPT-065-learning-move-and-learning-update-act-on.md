---
id: RPT-065
title: learning-move and learning-update act on the wrong learning for a malformed ID
type: bug
severity: medium
status: triaged
created: 2026-12-28
triaged: 2026-12-28
task-id: TSK-120
---

## Observed

`normalizeIdInput` reads the ID with `parseInt` (`plugins/flowstate/src/core/id.ts:33` and `:37`), which stops at the first non-digit and ignores the rest. `learning-move`, `learning-update` and `learning-compress` all resolve their ID through it, so a malformed ID changes a learning the caller did not name exactly, and the command exits 0. The task commands reject the same kind of input with "not found" and exit 1.

## Reproduction

In a scratch backlog with LRN-001 "alpha redis" and LRN-002 "beta kafka":

```bash
flowstate learning-move "1,2" --to archived              # exit 0, archives LRN-001 only
flowstate learning-update "LRN-002x" --title Overwritten # exit 0, rewrites LRN-002
flowstate learning-list --status all --json true | jq -c '.[]|[.id,.title,.status]'
# ["LRN-001","alpha redis","archived"]
# ["LRN-002","Overwritten","active"]
```

`learning-update 3.9 --title Overwritten` rewrites LRN-003 in the same way.

## Expected

An ID that is not `LRN-<digits>` or plain digits exits 1 naming the input, and no file changes. The documented shorthand (`5`, `lrn-5`, `LRN-005`) keeps working.
