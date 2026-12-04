---
id: RPT-047
title: detect-packages silently drops a package whose package.json is malformed and exits 0
type: bug
severity: low
status: triaged
created: 2026-12-04
triaged: 2026-12-04
task-id: TSK-102
---

## Observed

`readPackageInfo` in `plugins/dev-workflow/src/core/packages.ts:32` wraps the read and the
`JSON.parse` in one `try` and returns null from a bare `catch`. A missing `package.json` and a
`package.json` that fails to parse look the same, so `detectPackages`
(`plugins/dev-workflow/src/commands/detect-packages.ts:38`) skips the package without a word.
This is the `catch → return empty` shape that LRN-001 and the repo rules forbid.

Reproduction against the committed build:

```
cd "$(mktemp -d)" && git init -q && mkdir -p packages/a
printf '{"name":"@x/a",}\n' > packages/a/package.json
node <repo>/plugins/dev-workflow/dist/bin/dev-workflow.js detect-packages --files packages/a/x.ts --json true; echo "exit=$?"
{
  "packages": []
}
exit=0
```

## Impact

The `changeset` skill (`plugins/dev-workflow/skills/changeset/SKILL.md:44`) reads an empty list as
"nothing to version, stop". A touched package with a broken `package.json` therefore gets no
changeset, and nothing tells the user why.

## Expected

A missing `package.json` (ENOENT/ENOTDIR) still means "not a package", and a `package.json`
without a `name` keeps returning null as today. A `package.json` that cannot be read or parsed
makes the command exit 2 with a message that names the file.
