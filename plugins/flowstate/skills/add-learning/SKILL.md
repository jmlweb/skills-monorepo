---
name: add-learning
description: Captures a non-obvious insight as a searchable learning linked to the active task. Use when the user says "learned something", "TIL", "note this", "remember this for next time", or when a non-obvious discovery is made while working. Not for logging session progress (use log-progress) or filing bugs (use report).
argument-hint: [learning description]
allowed-tools: [Read, "Bash(node:*)", Glob]
---

# Add Learning

## Arguments

Learning description (optional): $ARGUMENTS

## Prerequisites

Resolve the backlog directory: run `node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" path` and call its output `{{BACKLOG}}` (it errors when no backlog exists). Verify `{{BACKLOG}}` exists. If not, tell the user to run `/flowstate:setup` first. Start every CLI command with `node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js"`, with no variable assignment or `cd` before it: permission rules match the start of the command. Rewrite a denied call that was in any other form; if it was already in this form, stop and tell the user.

## Workflow

The default mode is **auto-draft**: write the learning directly from available context, no questions. Only fall back to interactive mode when context is genuinely insufficient.

### 1. Decide Mode

**Auto-draft mode** (preferred): use it if ANY of these are true:
- `$ARGUMENTS` is non-empty
- The recent conversation contains a clear insight (a discovery, a gotcha, "ah, that failed because…", a confirmed root cause, a non-obvious pattern that worked)

**Interactive mode**: only if `$ARGUMENTS` is empty AND no clear insight is present in recent context.

Done when: a mode is chosen.

### 2a. Auto-Draft Mode

Derive every field from `$ARGUMENTS` + recent conversation, without asking:

- **Title** — one short line capturing the insight
- **Context** — what was being worked on when the discovery happened
- **Insight** — the non-obvious part, the *why*
- **Application** — what to do (or avoid) in the future
- **Tags** — derive from content keywords; if a task is being linked (see Step 3), include its tags too

Done when: Title, Context, Insight, Application and Tags are all filled.

### 2b. Interactive Mode

Ask only when context is missing:

1. **What did you learn?** — Brief title
2. **Context** — What were you doing when you discovered this?
3. **Insight** — Why is this important? What's the non-obvious part?
4. **Application** — What should you do (or avoid) in the future?
5. **Tags** — Freeform labels (e.g., `database`, `testing`, `deployment`)

Done when: the user has answered all five questions.

### 3. Link to Active Task (no prompt unless ambiguous)

List active tasks with `node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" task-list --status active --json true`:

- **Exactly 1 active task** → link automatically (`--task TSK-XXX`).
- **Multiple active tasks** → ask which one (or none) this relates to.
- **Zero active tasks** → omit `--task`.

Done when: `--task` is set to one TSK ID or omitted.

### 4. Create Learning via CLI

```bash
node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" learning-create --title "{{TITLE}}" --tags "{{TAGS}}" --task {{TSK_ID}} --body - <<'BODY'
{{LEARNING_CONTENT}}
BODY
```

Phrase `{{TITLE}}` and `{{TAGS}}` without `"`, `$` or backticks: they sit inside double quotes. `{{LEARNING_CONTENT}}` uses three headings, in this order: `## Context`, `## Insight`, `## Application`.

The CLI assigns the ID, creates the directory, and updates the index. Omit `--task` when no task is linked.

The CLI dedupes by title. Two outcomes need handling:

- **Exit 1, `Duplicate of LRN-{{ID}}`** — read that learning. When the draft adds a fact it lacks (a cause, a second workaround, another machine), merge the fact into its body with `learning-update LRN-{{ID}} --body -` and report `Updated LRN-{{ID}}`. Otherwise report `Skipped — duplicate of LRN-{{ID}}: {{TITLE}}`. Re-run with `--force true` only when the two insights differ despite the similar titles. In interactive mode, show the duplicate and ask which of the three the user wants before acting.
- **Success with a `similar` list** — name those IDs in the confirmation so the user can merge them.

Done when: the CLI prints the new LRN ID, or the duplicate is updated or reported as skipped.

### 5. Confirm

```
Added LRN-{{ID}}: {{TITLE}}
  Tags: {{TAGS}}
  Linked to: TSK-{{XXX}} (or "No active task")
  Directory: {{BACKLOG}}/learnings/LRN-{{ID}}-{{slug}}/
  Similar: LRN-{{ID1}}, LRN-{{ID2}}        ← only when the CLI listed any

Edit the file directly to refine. Add screenshots/attachments to the directory.
```
