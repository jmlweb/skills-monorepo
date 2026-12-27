---
id: RPT-059
title: dev-workflow, code-hygiene and atlassian-polish CLIs silently ignore unknown flags that carry a value
type: bug
severity: medium
status: triaged
created: 2026-12-22
triaged: 2026-12-22
task-id: TSK-114
---

## Observed

`parseFlags` stores every `--key value` pair and nothing checks `key` against the flags the command accepts: `plugins/dev-workflow/src/core/args.ts:16-20`, with the same parser in `plugins/code-hygiene/src/core/args.ts` and `plugins/atlassian-polish/src/core/args.ts`. A misspelt flag with a value is dropped and the command runs with its defaults. RPT-030 (TSK-085) fixed this for flowstate only, with `rejectUnknownFlags` in `plugins/flowstate/src/core/args.ts`.

## Reproduction

On a branch whose only commit over `main` adds a file with an AWS key, and with nothing staged:

```bash
node plugins/dev-workflow/dist/bin/dev-workflow.js scan-secrets --rnage main...HEAD
# No secrets detected in staged changes.   (exit 0)
node plugins/dev-workflow/dist/bin/dev-workflow.js scan-secrets --range main...HEAD
# [secret-pattern] aws access key — z.txt:1   (exit 1)
```

In the other two plugins:

```bash
node plugins/code-hygiene/dist/bin/code-hygiene.js test-static-scan --cdw /nonexistent
# 0 tests in 0 files ...   (exit 0, scanned the current directory)
echo 'see PROJ-1' | node plugins/atlassian-polish/dist/bin/atlassian-polish.js md-to-adf --jira https://a.atlassian.net --project PROJ
# plain text, no link   (exit 0; the real flags are --jira-base and --projects)
```

## Impact

Skills and agents trust the exit code. A misspelt `--range` turns the secret gate before a push into a clean pass.

## Expected

Each command rejects flags it does not accept, naming the flag and the accepted ones, with exit 2 (the hard-error code of these three CLIs).
