#!/usr/bin/env bash
# SessionStart hook: in a project with a backlog, put the backlog's state and the two
# habits that keep it useful into the session. They used to sit in the root SKILL.md body,
# which loads only when that skill fires, so most sessions never saw them.
# Silent everywhere else: a project without a backlog gets no flowstate text at all.
set -euo pipefail
trap 'exit 0' ERR

cat >/dev/null # the payload is not needed; drain it so the writer never sees a closed pipe

emit() { # $1 = additionalContext
  jq -n --arg context "$1" '{
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: $context }
  }'
}

HABITS="A failed command may match a learning: the flowstate failure hook names it when one does. A non-obvious discovery made while working (surprising root cause, hidden constraint, tool quirk) is worth capturing with the flowstate:add-learning skill as soon as it is confirmed; the CLI refuses duplicates."

# GitHub mode: tasks are issues, and counting them needs the network. State only the mode.
if [ "$(printf '%s' "${FLOWSTATE_BACKEND:-}" | tr '[:upper:]' '[:lower:]')" = "github" ]; then
  emit "This project keeps a flowstate backlog in GitHub Issues (tasks, ideas, reports) with learnings on disk. ${HABITS}"
  exit 0
fi

# Same resolution rule as the CLI (src/core/paths.ts) and pre-commit-reminder.sh.
find_up() { # $1 = marker names (space separated)
  local dir="$PWD" marker
  while :; do
    for marker in $1; do
      [ -e "$dir/$marker" ] && { echo "$dir"; return 0; }
    done
    [ "$dir" = "/" ] && return 1
    dir=$(dirname "$dir")
  done
}

if [ -n "${FLOWSTATE_BACKLOG_DIR:-}" ]; then
  case "$FLOWSTATE_BACKLOG_DIR" in
    /*) ROOT_DIR="$FLOWSTATE_BACKLOG_DIR" ;;
    *) ROOT_DIR="$(find_up '.git .backlog' || echo "$PWD")/$FLOWSTATE_BACKLOG_DIR" ;;
  esac
else
  PROJECT=$(find_up '.backlog') || exit 0
  ROOT_DIR="$PROJECT/.backlog"
fi
[ -d "$ROOT_DIR" ] || exit 0

count() { # $1 = dir holding one .md file per entity
  [ -d "$1" ] || { echo 0; return; }
  find "$1" -mindepth 1 -maxdepth 1 -type f -name '*.md' | wc -l | tr -d ' '
}

ACTIVE=$(count "$ROOT_DIR/tasks/active")
PENDING=$(count "$ROOT_DIR/tasks/pending")
REPORTS=$(count "$ROOT_DIR/reports/pending")
# Archiving keeps the directory and flips the status line, so count files, not directories.
LEARNINGS=0
for f in "$ROOT_DIR"/learnings/LRN-*/index.md; do
  [ -f "$f" ] || continue
  grep -qE '^status: (archived|superseded)' "$f" || LEARNINGS=$((LEARNINGS + 1))
done

emit "This project has a flowstate backlog at ${ROOT_DIR}: ${ACTIVE} active and ${PENDING} pending tasks, ${REPORTS} reports awaiting triage, ${LEARNINGS} active learnings. ${HABITS}"
