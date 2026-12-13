---
id: RPT-052
title: md-to-adf nests headings, rules, tables, checklists and blockquotes inside a blockquote, which ADF forbids
type: bug
severity: medium
status: triaged
created: 2026-12-13
triaged: 2026-12-13
task-id: TSK-107
---

## What happens

`md-to-adf` parses the lines of a Markdown blockquote with the full block parser and puts every result inside the `blockquote` node. A quoted heading, rule, table, checklist or nested quote therefore becomes a child of `blockquote`, and the command exits 0.

The ADF spec limits blockquote content to `paragraph`, `bulletList`, `orderedList`, `codeBlock`, `mediaGroup` and `mediaSingle` (https://developer.atlassian.com/cloud/jira/platform/apis/document/nodes/blockquote/). The emitted document is outside the schema the description field accepts.

`references/atlassian-formats.md:56-68` documents that the converter exits 2 with a `line N:` message on input it cannot convert. This input is converted silently into an invalid document instead.

## Where

`plugins/atlassian-polish/src/core/md-to-adf.ts:212`: `out.push({ type: "blockquote", content: parseBlocks(quoted, ctx) });` with no check on the child node types.

## Reproduction

```bash
A=plugins/atlassian-polish/dist/bin/atlassian-polish.js
for m in $'> # h\n' $'> ---\n' $'> > nested\n' $'> - [ ] t\n' $'> | a |\n> |---|\n> | 1 |\n'; do
  printf '%s' "$m" | node $A md-to-adf | jq -c '.content[0].content|map(.type)'
done
```

Observed output (every run exits 0):

```
["heading"]
["rule"]
["blockquote"]
["taskList"]
["table"]
```

Expected: either exit 2 with `line N: <construct> is not allowed inside a blockquote in ADF`, or a schema-valid fallback (for example, the heading as a bold paragraph).
