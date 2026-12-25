---
id: RPT-061
title: scan-secrets preview prints other secrets on the same line in clear
type: security
severity: medium
status: triaged
created: 2026-12-25
triaged: 2026-12-25
task-id: TSK-116
---

## Observed

`redact` in `plugins/dev-workflow/src/commands/scan-secrets.ts:170` masks only the one match it receives: `line.replace(match, masked)`. `scanDiff` (`scan-secrets.ts:111`) calls it once per pattern, and `regex.exec` returns only the first match. Any other secret on the line is copied unmasked into `preview`, which goes to the terminal, the `--json` output and so the Claude transcript.

## Reproduction

```bash
cd "$(mktemp -d)" && git init -q
printf '%s\n' 'const a = { password: "firstsecret1" }, b = { password: "secondsecret2" };' > a.ts
git add a.ts
node <repo>/plugins/dev-workflow/dist/bin/dev-workflow.js scan-secrets
```

The preview masks `firstsecret1` and prints `secondsecret2` in full. With two different patterns on one line (a GitHub token and a password), there are two findings, and each preview prints the secret the other one masks.

## Expected

A preview never holds a value that any content pattern matches: every match of every pattern on the line is masked before the preview is built.
