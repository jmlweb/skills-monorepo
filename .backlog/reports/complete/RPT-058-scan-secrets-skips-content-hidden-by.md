---
id: RPT-058
title: scan-secrets skips content hidden by gitattributes, textconv or diff.relative
type: security
severity: medium
status: triaged
created: 2026-12-22
triaged: 2026-12-22
task-id: TSK-113
---

## Observed

`plugins/dev-workflow/src/core/git.ts:10-14` pins the diff prefixes and `--no-ext-diff`, but leaves three other settings that change what `git diff` prints. In each case `scan-secrets` exits 0 with "No secrets detected" although a staged text file holds a key:

- A `-diff` attribute in `.gitattributes`: git prints `Binary files /dev/null and b/config.txt differ` and no added lines.
- A `diff=<driver>` attribute with `diff.<driver>.textconv` configured: git prints the converted text, not the committed text.
- `diff.relative=true` with the command run from a subdirectory: paths outside that directory disappear from both the diff and `--name-only`, so filename checks are skipped too.

LRN-048 covers `diff.noprefix`, `diff.mnemonicPrefix`, `core.quotePath` and `diff.external` only.

## Reproduction

```bash
cd "$(mktemp -d)" && git init -q
echo 'k=AKIAIOSFODNN7EXAMPLE' > config.txt
echo 'config.txt -diff' > .gitattributes
git add -A
node <repo>/plugins/dev-workflow/dist/bin/dev-workflow.js scan-secrets; echo "exit $?"
# No secrets detected in staged changes.
# exit 0
```

Without `.gitattributes` the same file reports the AWS key and exits 1.

- textconv: use `config.txt diff=foo` in `.gitattributes` and `git config diff.foo.textconv "echo clean"`. Same clean result.
- diff.relative: drop `.gitattributes`, run `git config diff.relative true`, then run the command from an empty subdirectory. Same clean result.

## Expected

Added lines are scanned whatever the attributes or user config say. Checked by hand on these repositories: `--text` restores the lines under `-diff`, `--no-textconv` restores the committed text, and `--no-relative` restores the missing path.

`--text` also prints the content of real binary files, so the fix must keep a commit with a large binary within `MAX_BUFFER` (`git.ts:4`) or handle that case explicitly.
