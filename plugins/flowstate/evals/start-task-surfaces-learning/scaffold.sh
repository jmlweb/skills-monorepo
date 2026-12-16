#!/usr/bin/env bash
# Fixture: one pending task and one learning that shares its tags.
set -euo pipefail
CLI="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/dist/bin/flowstate.js"
node "$CLI" setup --project-name Fixture >/dev/null
node "$CLI" learning-create \
  --title "pnpm build via turbo can fail with Exec format error; run turbo from node_modules" \
  --tags "tooling,build,turbo" --body - >/dev/null <<'BODY'
## Context
pnpm build failed with "unable to spawn child process: Exec format error (os error 8)".
## Insight
The pnpm wrapper on PATH has no shebang, so turbo cannot exec it.
## Application
Run ./node_modules/.bin/turbo run build directly.
BODY
node "$CLI" task-create --title "Speed up the turbo build pipeline" --priority P2 --tags "build,turbo" \
  --criteria '["pnpm build finishes in under 60 seconds"]' --description "The build takes four minutes." >/dev/null
