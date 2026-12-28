---
id: RPT-066
title: A title that starts with [ and ends with ] is read back as a list
type: bug
severity: low
status: triaged
created: 2026-12-28
triaged: 2026-12-28
task-id: TSK-121
---

## Observed

`parseValue` treats any frontmatter value that starts with `[` and ends with `]` as a list (`plugins/flowstate/src/core/frontmatter.ts:37`), whatever the key. `serializeFrontmatter` writes titles without quoting, so a title of that shape is stored correctly but read back without its outer brackets and with the space after each comma removed. `task-list` and `index-rebuild` then show the damaged title, and the index row written by `task-create` differs from the rebuilt one.

## Reproduction

In a scratch backlog:

```bash
flowstate task-create --title "[Bug] crash, on [x]" --priority P2 --criteria '["c"]' --body x
grep crash .backlog/tasks/index.md
# | TSK-001 | [Bug] crash, on [x] | P2 |  | 2026-12-28 |
flowstate index-rebuild
grep crash .backlog/tasks/index.md
# | TSK-001 | Bug] crash,on [x | P2 |  | 2026-12-28 |
flowstate task-list --json true | jq -c '.[].title'
# "Bug] crash,on [x"
```

## Expected

A title reads back exactly as it was given. Only list fields such as `tags` and `depends-on` are parsed as lists.
