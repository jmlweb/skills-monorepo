---
id: RPT-063
title: read-only zones accept ./ and leading-slash globs that never match
type: bug
severity: medium
status: triaged
created: 2026-12-25
triaged: 2026-12-25
task-id: TSK-118
---

## Observed

`parseZonesConfig` accepts any non-empty glob (`plugins/dev-workflow/src/core/read-only-zones.ts:100`), but `checkTarget` tests it against a root-relative path with no leading `./` or `/`. A zone written as `./dist/**`, or as `/dist/**` in gitignore style, can never match. The hook exits 0 with no message, so the user believes the files are protected and they are not. Other config mistakes (bad JSON, empty glob, missing why) fail closed with exit 2.

## Reproduction

```bash
cd "$(mktemp -d)" && git init -q && mkdir -p .claude dist
for g in 'dist/**' './dist/**' '/dist/**'; do
  printf '[{"glob":"%s","why":"x"}]' "$g" > .claude/read-only-zones.json
  echo "{\"tool_input\":{\"file_path\":\"$PWD/dist/a.js\"},\"cwd\":\"$PWD\"}" |
    CLAUDE_PROJECT_DIR=$PWD node <repo>/plugins/dev-workflow/dist/bin/read-only-zones-hook.js 2>/dev/null
  echo "$g exit $?"
done
# dist/** exit 2
# ./dist/** exit 0
# /dist/** exit 0
```

## Expected

Both forms name the project root, so they protect the same files as `dist/**`.
