---
id: RPT-050
title: md-to-adf bare-URL linker keeps autolink angle brackets and cuts URLs at a closing parenthesis
type: bug
severity: low
status: triaged
created: 2026-12-10
triaged: 2026-12-10
task-id: TSK-105
---

## Description

The bare-URL branch of the inline parser (`plugins/atlassian-polish/src/core/md-to-adf.ts:615-621`) produces wrong links in two common cases. Both exit 0, so the polish skill writes the broken text to Jira.

1. **CommonMark autolinks `<https://…>`.** No branch consumes the angle brackets. `<` is not alphanumeric, so the bare-URL branch fires on the `h` after it, and the regex `[^\s<>]+` stops before `>`. The result is a link with a literal `<` before it and `>` after it in the Jira text.
2. **URLs that end in a balanced parenthesis** (e.g. Wikipedia `Foo_(bar)`). The trailing-punctuation strip `replace(/[.,;:!?)]+$/, "")` drops every closing `)`, even when the URL holds the matching `(`. The href points to a wrong page (`…/Foo_(bar`) and a stray `)` follows the link.

No test in `src/core/md-to-adf.test.ts` covers `<http` input.

## Reproduction

```bash
cd plugins/atlassian-polish
printf '%s\n' 'Docs: <https://x.com/docs>.' | node dist/bin/atlassian-polish.js md-to-adf | jq -c '.content[0].content'
# [{"type":"text","text":"Docs: <"},{"type":"text","text":"https://x.com/docs","marks":[{"type":"link",...}]},{"type":"text","text":">."}]
printf '%s\n' 'go https://en.wikipedia.org/wiki/Foo_(bar) now' | node dist/bin/atlassian-polish.js md-to-adf | jq -c '.content[0].content'
# [..."href":"https://en.wikipedia.org/wiki/Foo_(bar"...},{"type":"text","text":") now"}]
```

## Expected

- `<https://x.com/docs>` becomes a link with no `<` or `>` text around it (CommonMark autolink).
- A trailing `)` stays in the URL when the URL holds an unmatched `(`, as GFM's extended autolink rule does.

## Suggested Fix

Add an autolink branch for `<scheme://…>` before the bare-URL branch. In the bare-URL branch, strip a trailing `)` only while the URL has more `)` than `(`.
