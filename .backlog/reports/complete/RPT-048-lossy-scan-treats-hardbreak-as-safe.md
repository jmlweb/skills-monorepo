---
id: RPT-048
title: lossy-scan treats hardBreak as safe but md-to-adf never emits one
type: bug
severity: medium
status: triaged
created: 2026-12-07
triaged: 2026-12-07
task-id: TSK-104
---

## Description

`plugins/atlassian-polish/src/core/lossy-scan.ts:19-23` lists `hardBreak` in `ADF_SAFE`, the set of "node types md-to-adf can produce from Markdown". md-to-adf never produces a `hardBreak`: `plugins/atlassian-polish/src/core/md-to-adf.ts:229` joins paragraph lines with a space (`parseInline(para.join(" "), [])`), and the file has no `hardBreak` code path at all (`rg hardBreak plugins/atlassian-polish/src/core/md-to-adf.ts` finds nothing).

So `lossy-scan --adf` reports a Jira description with line breaks inside a paragraph as loss-free (exit 0). The polish rewrite then goes through md-to-adf and joins those lines into one, which is the silent flattening lossy-scan exists to catch.

## Reproduction

```bash
cd plugins/atlassian-polish
echo '{"type":"doc","version":1,"content":[{"type":"paragraph","content":[{"type":"text","text":"line one"},{"type":"hardBreak"},{"type":"text","text":"line two"}]}]}' > /tmp/a.json
node dist/bin/atlassian-polish.js lossy-scan --adf /tmp/a.json   # {"findings":[],"blocking":0}, exit 0
printf 'line one  \nline two' | node dist/bin/atlassian-polish.js md-to-adf
# {"type":"doc","version":1,"content":[{"type":"paragraph","content":[{"type":"text","text":"line one line two"}]}]}
printf 'line one\\\nline two' | node dist/bin/atlassian-polish.js md-to-adf
# ... "text":"line one\\ line two"   (backslash kept, break lost)
```

## Expected

Either md-to-adf turns a CommonMark hard break (two trailing spaces or a trailing backslash) into an ADF `hardBreak` node, or lossy-scan stops listing `hardBreak` as safe so it reports the loss.

## Suggested Fix

Emit `{ "type": "hardBreak" }` in md-to-adf for both hard-break forms. That makes the `ADF_SAFE` entry true. Add a test that pins it.
