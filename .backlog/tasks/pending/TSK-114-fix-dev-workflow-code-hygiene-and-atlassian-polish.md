---
id: TSK-114
title: Fix: dev-workflow, code-hygiene and atlassian-polish CLIs silently ignore unknown flags that carry a value
status: pending
priority: P3
tags: [dev-workflow, code-hygiene, atlassian-polish, cli, validation]
created: 2026-12-22
source: report/RPT-059
depends-on: []
---

# Fix: dev-workflow, code-hygiene and atlassian-polish CLIs silently ignore unknown flags that carry a value

## Description

From RPT-059. `parseFlags` (`plugins/dev-workflow/src/core/args.ts:16-20`, same parser in code-hygiene and atlassian-polish) stores any `--key value` pair and no command checks the key, so a misspelt `--range` makes `scan-secrets` scan staged changes and exit 0. Port `rejectUnknownFlags` from `plugins/flowstate/src/core/args.ts` with an allowlist per command. The plugins cannot share runtime code, so each keeps its own copy. See RPT-059 for the reproductions.

## Acceptance Criteria

- [ ] Every command of the three CLIs exits 2 on a flag it does not accept, naming the flag and the accepted flags
- [ ] scan-secrets --rnage main...HEAD exits 2 instead of scanning staged changes
- [ ] Every flag the skills, shared files and READMEs pass to these CLIs is still accepted
- [ ] Colocated vitest cases cover an unknown flag with a value in each plugin
- [ ] dist/ rebuilt and committed in the three plugins

## Notes

## Learnings

## Progress Log

- [2026-12-22] Created