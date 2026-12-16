---
name: start-task
description: Moves a task from pending to active, surfaces relevant learnings, and begins implementation. Use when the user says "start task", "begin working on", "pick up task", or "work on TSK-XXX". Not for choosing which task (use next-task).
argument-hint: [task ID, number, or a description of new work]
allowed-tools: [Read, Write, Edit, Bash, Glob, Grep]
model: haiku
---

# Start Task

## Arguments

Task identifier or description (optional): $ARGUMENTS — accepts `TSK-001`, `001`, `1`, or free text describing work that has no task yet.

## Prerequisites

Resolve the backlog directory: run `node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" path` and call its output `{{BACKLOG}}` (it errors when no backlog exists). Verify `{{BACKLOG}}` exists. If not, tell the user to run `/flowstate:setup` first. Write every CLI call as the full `node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" ...` command; never put `node <path>` in a shell variable (zsh does not word-split it).

## Workflow

### 1. Identify Task

`$ARGUMENTS` is an ID when it is `TSK-` plus digits, or digits alone; anything else is free text, and the work has no task yet. Create one without asking, then continue from Step 3 with the new ID:

```bash
node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" task-create --title "{{TITLE}}" --priority P2 --tags "{{TAGS}}" --criteria '{{CRITERIA_JSON}}' --source manual --body - <<'BODY'
{{DESCRIPTION}}
BODY
```

Derive a short `{{TITLE}}`, 1-3 `{{TAGS}}` and 2-4 testable criteria from the text and the conversation. Phrase `{{TITLE}}` and `{{TAGS}}` without `"`, `$` or backticks: they sit inside double quotes. `{{CRITERIA_JSON}}` is a JSON array of strings inside single quotes: phrase each criterion without `'`, `"` or `\`.

If `$ARGUMENTS` is an ID, find the matching task in `node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" task-list --status pending --json true` and read the file at its `path`. If it is not there but is listed by `task-list --status active --json true`, the task is already started — skip Step 4 (no move) and go to Step 5. If found nowhere, say so and stop.

If no argument, list all pending non-blocked tasks and ask which to start.

Done when: one task file is resolved or created, or the skill has stopped.

### 2. Validate

- The task file is in `tasks/pending/`
- Its frontmatter `status` is `pending`. When it is `blocked`, show the `blocked-by` reason, suggest `/flowstate:block-task` to unblock it, and stop

Done when: the task is in `tasks/pending/` with `status: pending`, or the block reason has been shown and the skill stopped.

### 3. Load Context

Before moving the task, gather relevant context automatically:

1. **Learnings**: Search for relevant learnings using the CLI. Pass the task's tags and its title + description as the query for maximum keyword coverage:
   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" learning-search --tags "{{TASK_TAGS}}" --query "{{TASK_TITLE}} {{TASK_DESCRIPTION_FIRST_LINE}}" --limit 3 --json true
   ```
   Phrase `{{TASK_TAGS}}`, `{{TASK_TITLE}}` and `{{TASK_DESCRIPTION_FIRST_LINE}}` without `"`, `$` or backticks: they sit inside double quotes. The CLI returns only active learnings, scored by tag match and keyword relevance. Use the `title`, `tags`, and `reasons` fields to summarize relevance. Only read the full learning file if the user asks for details. Results whose `source` is not `local` belong to another project: read them from their `backlog` path, never edit or archive them.
2. **Active tasks**: run `node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" task-list --status active --json true` to list what else is in progress — helps the user understand current workload and spot potential overlaps.
3. **Pending reports**: scan the titles from `node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" report-list --json true` for anything related to this task's scope — avoids working on something with a known open issue.

With no matching learnings or reports, say nothing about them.

Done when: learnings, active tasks and reports have been checked.

### 4. Move Task to Active

```bash
node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" task-move {{ID}} --to active
```

The CLI moves the file, sets `status: active` and `started`, logs an entry, and updates `tasks/index.md`.

Done when: the CLI reports the task in `tasks/active/`.

### 5. Show Task Summary and Begin

Show the summary, then start implementing immediately: invoking `/start-task` was the confirmation.

```
Started TSK-{{ID}}: {{TITLE}}

## Acceptance Criteria
- [ ] Criterion 1
- [ ] Criterion 2

## Relevant Learnings          ← only if matches found
- LRN-XXX: {{TITLE}} — {{key insight}}

## Also Active                 ← only if other active tasks exist
- TSK-YYY: {{TITLE}}

Reminders: /flowstate:add-learning · /flowstate:block-task · /flowstate:complete-task
```

After printing the summary, proceed directly: read the relevant code, make changes, run tests.

Done when: the summary block is printed and implementation has begun.

## Notes

- Multiple tasks can be active simultaneously
- Starting a task leaves other tasks free to start
