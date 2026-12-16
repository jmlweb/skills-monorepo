#!/usr/bin/env bash
# PostToolUseFailure hook: when a failed Bash call matches a learning already in the
# backlog, name it, so a known problem is read instead of rediscovered. With no match, a
# failed test command still gets the /flowstate:report suggestion.
# PostToolUse only fires on success, so a failed Bash call never reaches it. The failure
# payload carries no exit_code field: the docs say to key on tool_name, is_interrupt and
# the `Exit code N` first line of `error`.
set -euo pipefail
# This hook only ever adds a hint: a payload it cannot read must not surface as a hook error.
trap 'exit 0' ERR

INPUT=$(cat)

TOOL_NAME=$(printf '%s' "$INPUT" | jq -r '.tool_name // empty')
[ "$TOOL_NAME" = "Bash" ] || exit 0

IS_INTERRUPT=$(printf '%s' "$INPUT" | jq -r '.is_interrupt // false')
[ "$IS_INTERRUPT" = "false" ] || exit 0

COMMAND=$(printf '%s' "$INPUT" | jq -r '.tool_input.command // empty')
ERROR=$(printf '%s' "$INPUT" | jq -r '.error // empty')

# A bare failure message without an exit-code line means the shell never started.
EXIT_CODE=$(printf '%s' "$ERROR" | sed -n '1s/^Exit code \([0-9][0-9]*\).*/\1/p')
[ -n "$EXIT_CODE" ] && [ "$EXIT_CODE" != "0" ] || exit 0

emit() { # $1 = additionalContext
  jq -n --arg context "$1" '{
    hookSpecificOutput: { hookEventName: "PostToolUseFailure", additionalContext: $context }
  }'
}

# The CLI resolves the backlog from its cwd, like every skill call does. Any failure here
# (no node, no backlog, unreadable learning) is silent: this hook only ever adds a hint.
CLI="$(dirname "$0")/../dist/bin/flowstate.js"
HOOK_CWD=$(printf '%s' "$INPUT" | jq -r '.cwd // empty')
MATCH=""
# With nothing after the exit-code line, the only words to match are the command's own, and
# a command that names a tool is not evidence of that tool's known failure.
ERROR_DETAIL=$(printf '%s' "$ERROR" | sed '1d' | tr -d '[:space:]')
if [ -n "$ERROR_DETAIL" ] && command -v node >/dev/null 2>&1; then
  # jq builds the whole sentence: a title is free text and may hold tabs or quotes.
  MATCH=$(
    { [ -z "$HOOK_CWD" ] || cd "$HOOK_CWD" 2>/dev/null || exit 0
      printf '%s\n%s' "$COMMAND" "$ERROR" | node "$CLI" learning-match --text - --json true 2>/dev/null
    } | jq -r '.[0] // empty | "This failure matches a learning already recorded in this project'"'"'s backlog: \(.id): \(.title). Its fix is written up in \(.path)."' 2>/dev/null
  ) || MATCH=""
fi

if [ -n "$MATCH" ]; then
  emit "$MATCH"
  exit 0
fi

printf '%s' "$COMMAND" | grep -qiE '(vitest|jest|pytest|cargo test|go test|npm test|pnpm test)' || exit 0

emit "Tests failed. Consider running /flowstate:report to document this issue if it's unexpected."
