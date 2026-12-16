#!/usr/bin/env bash
# Fixture: an active task whose acceptance criteria are neither ticked nor evidenced.
set -euo pipefail
CLI="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/dist/bin/flowstate.js"
node "$CLI" setup --project-name Fixture >/dev/null
node "$CLI" task-create --title "Add retry to the sync job" --priority P2 --tags "sync" \
  --criteria '["Sync retries 3 times on a 5xx","The retry delay is jittered"]' --description "The nightly sync gives up on the first 5xx." >/dev/null
node "$CLI" task-move TSK-001 --to active >/dev/null
