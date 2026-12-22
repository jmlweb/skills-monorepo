---
id: RPT-060
title: scan-secrets misses a hardcoded password under a quoted key such as JSON
type: security
severity: medium
status: triaged
created: 2026-12-22
triaged: 2026-12-22
task-id: TSK-115
---

## Observed

The "hardcoded password" pattern in `plugins/dev-workflow/src/commands/scan-secrets.ts:62` (`CONTENT_PATTERNS`, last entry) expects `:` or `=` right after the key: `(?:password|passwd|pwd)\s*[:=]`. In JSON, and in any object literal with quoted keys, a closing quote sits between the key and the colon, so the pattern never matches. A password in a JSON config file passes the scan.

## Reproduction

```bash
cd "$(mktemp -d)" && git init -q
printf '%s\n' '{ "password": "correcthorse1" }' > config.json
git add -A
node <repo>/plugins/dev-workflow/dist/bin/dev-workflow.js scan-secrets; echo "exit $?"
# No secrets detected in staged changes.
# exit 0
```

The same value under an unquoted key, `const c = { password: "correcthorse1" }` in `config.ts`, reports `hardcoded password` and exits 1.

## Expected

An optional closing quote after the key is accepted, so `"password": "..."` and `'password': '...'` are reported like the unquoted form.
