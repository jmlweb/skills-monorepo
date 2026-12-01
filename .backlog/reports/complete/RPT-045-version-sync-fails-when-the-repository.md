---
id: RPT-045
title: version-sync fails when the repository path contains a space
type: bug
severity: low
status: triaged
created: 2026-12-01
triaged: 2026-12-01
task-id: TSK-100
---

## Observed

`scripts/version-sync.js:11` computes the repo root as `new URL("..", import.meta.url).pathname`. `URL.pathname` stays percent-encoded, so a checkout under a directory with a space (or any other character URLs escape) yields `/…/my%20repo/`, and the first `readFileSync` fails. `pnpm version:sync`, `pnpm bump` (`scripts/bump-plugin.sh:40` calls it after already rewriting `package.json` and `plugin.json`, leaving the plugin half-bumped) and the CI `version:sync` gate all depend on this script.

## Reproduction

```bash
B="$(mktemp -d)/my repo" && mkdir -p "$B/plugins/flowstate"
cp -r <repo>/scripts <repo>/.claude-plugin "$B/"
cp -r <repo>/plugins/flowstate/.claude-plugin "$B/plugins/flowstate/"
cd "$B" && node scripts/version-sync.js; echo "exit $?"
# Error: Failed to read /tmp/tmp.Q7otqkZx41/my%20repo/.claude-plugin/marketplace.json: ENOENT: no such file or directory
# exit 1
```

## Expected

The root resolves to the real path: `fileURLToPath(new URL("..", import.meta.url))` from `node:url`. A test runs the script from a directory whose name contains a space.
