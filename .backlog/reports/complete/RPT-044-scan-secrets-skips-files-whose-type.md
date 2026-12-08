---
id: RPT-044
title: scan-secrets skips files whose type changed from symlink to regular file
type: security
severity: medium
status: triaged
created: 2026-12-01
triaged: 2026-12-01
task-id: TSK-099
---

## Observed

`plugins/dev-workflow/src/core/git.ts:18` sets `CHANGED_PATHS_FILTER = "--diff-filter=ACMR"`, used by `getStagedFiles`, `getStagedDiff`, `getRangeFiles` and `getRangeDiff` (`git.ts:35-90`). Git reports a path that changed type (symlink to regular file, or file to symlink) with status `T`, which the filter drops. When a tracked symlink is replaced by a regular file that holds a secret, `scan-secrets` sees neither the filename nor the added lines and exits 0 with "No secrets detected". TSK-095 widened the filter from `AM` to `ACMR` but left `T` out.

## Reproduction

```bash
cd "$(mktemp -d)" && git init -q && git config user.email a@b && git config user.name t
echo x > target && ln -s target config.js && git add . && git commit -qm init
unlink config.js
printf 'const k = "AKIAIOSFODNN7EXAMPLE";\nconst g = "ghp_aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789";\n' > config.js
git add config.js && git diff --cached --name-status   # T	config.js
node <repo>/plugins/dev-workflow/dist/bin/dev-workflow.js scan-secrets; echo "exit $?"
# No secrets detected in staged changes.
# exit 0
```

Staging the same content as a new file (`new.js`) reports the AWS key and exits 1.

## Expected

Type-changed paths are scanned like added and modified ones: include `T` in the filter (`--diff-filter=ACMRT`) for both the staged and the `--range` paths, with a test per path.
