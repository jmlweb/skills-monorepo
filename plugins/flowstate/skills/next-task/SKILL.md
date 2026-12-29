---
name: next-task
description: Recommends the best task to start next, or a parallel-safe group of up to 3. Use when the user asks "what should I work on?", "next task", "what's the priority?", or "what's next". Not for a full status dump (use overview).
allowed-tools: [Read, "Bash(node:*)", Glob, Grep]
---

# Next Task

When the highest-scoring candidates are independent (no shared files, no `depends-on` overlap), suggest up to 3 of them as a parallel group for `/flowstate:parallel`.

## Prerequisites

Resolve the backlog directory: run `node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" path` and call its output `{{BACKLOG}}` (it errors when no backlog exists). Verify `{{BACKLOG}}` exists. Start every CLI command with `node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js"`, with no variable assignment or `cd` before it: permission rules match the start of the command. Rewrite a denied call that was in any other form; if it was already in this form, stop and tell the user.

## Workflow

### 1. Read State

```bash
node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" task-list --status pending --json true
node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" task-list --status active --json true
```

When no pending tasks exist, check pending ideas next:

```bash
node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" idea-list --status pending --json true
```

Done when: pending and active lists are loaded (and pending ideas when no pending tasks exist).

### 2. Score Candidates

For each pending non-blocked task:

| Factor | Weight | Criteria |
|--------|--------|----------|
| Priority | High | P1 > P2 > P3 > P4 |
| Unblocked | High | No `blocked-by` field |
| Unblocks others | Medium | Other tasks list this in `depends-on` |
| Tag affinity | Low | Shares tags with recently completed tasks |
| Age | Low | Older tasks get slight preference |

Then label the eight highest-scoring tasks (the rows step 5 can show) by reading each one through its `path` from the list output, since the JSON carries no `depends-on` or criteria: **Blocked** when `depends-on` names a task that is not complete; **Needs review** when a criterion needs manual testing, visual judgment or external data; **Automatable** otherwise (clear criteria, code only). A Blocked task keeps its row with the label and leaves the top pick and the group.

Done when: every pending non-blocked task has a score and the eight highest carry a label.

### 3. Detect Parallel Group

Take the top-scoring candidate plus the next 1–2 highest-scoring ones and check whether they can run together. The group is parallel-safe only if **all** of these hold:

- No task in the group lists another task in the group via `depends-on`
- No shared file references — parse each task's Description and Acceptance Criteria for path-like tokens (e.g. `src/foo.ts`, `packages/x/`, `*.json`) and require disjoint sets. When a task gives only directory hints, treat any overlap (same directory or ancestor) as a conflict
- Tags and scope don't obviously collide on the same module (e.g. two tasks both tagged `auth` editing the same area is a conflict even if exact paths differ)
- Every member is labelled Automatable, because the group runs unattended in `/flowstate:parallel`; a Needs review task is offered alone, where the user watches it through `/flowstate:start-task`

Shrink the group from 3 → 2 → 1 until it satisfies the rules. If only the top pick survives, fall through to the single-pick presentation.

Done when: the group size is 1, 2 or 3 and satisfies all four rules.

### 4. Load Context

Run a single learning search covering the whole group (top pick + any parallel companions) so context loading stays one CLI call:

```bash
node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" learning-search --tags "{{ALL_GROUP_TAGS}}" --query "{{ALL_GROUP_TITLES_AND_FIRST_LINES}}" --limit 5 --json true
```

Phrase `{{ALL_GROUP_TAGS}}` and `{{ALL_GROUP_TITLES_AND_FIRST_LINES}}` without `"`, `$` or backticks: they sit inside double quotes. The CLI returns only active learnings, scored by tag match and keyword relevance. Use `title` and `reasons` to summarize relevance. Attribute each learning to the task(s) whose tags/title it overlaps with. Only read the full learning file if the user asks for details. Results whose `source` is not `local` belong to another project: read them from their `backlog` path, never edit or archive them.

Also scan `node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" report-list --json true` once for anything related to any task in the group.

If no matches, skip silently.

Done when: one learning search and one reports scan have run.

### 5. Present

**If the parallel group has 2–3 tasks:**

```

## Next Task Recommendation

### Parallel Group ({{N}} tasks)
These are independent and can run together via `/flowstate:parallel`:

| ID | Title | Priority | Label | Tags |
|----|-------|----------|-------|------|
| TSK-{{ID1}} | {{TITLE1}} | {{P1}} | Automatable | {{TAGS1}} |
| TSK-{{ID2}} | {{TITLE2}} | {{P2}} | Automatable | {{TAGS2}} |

Why this group: {{REASONING — priorities, no file overlap, unblocks others, etc.}}

### Relevant Learnings          ← only if matches found
- LRN-XXX (TSK-{{ID}}): {{TITLE}} — {{key insight}}

### Alternatives (top 5)
| ID | Title | Priority | Label | Notes |
|----|-------|----------|-------|-------|

Reply:
- `parallel` / `all` / `yes` — start all {{N}} via `/flowstate:parallel`
- a single ID/number — start just that one
- anything else — keep browsing
```

**If only a single pick is viable (no parallel-safe companions):**

```
## Next Task Recommendation

### Top Pick: TSK-{{ID}}
**{{TITLE}}** ({{PRIORITY}}, {{LABEL}}, tags: {{TAGS}})
Why: {{REASONING}}

### Relevant Learnings          ← only if matches found
- LRN-XXX: {{TITLE}} — {{key insight}}

### Alternatives (top 5)
| ID | Title | Priority | Label | Notes |
|----|-------|----------|-------|-------|

Reply with a task ID/number to start it, or anything else to keep browsing.
```

Show up to 5 alternatives in both forms; when more exist, add "… and N more pending." Every shown row carries its step 2 label; a Blocked row names the unresolved `depends-on` in Notes. The labels are advisory, so the user confirms the group.

Done when: one of the two recommendation blocks is printed.

### 6. Handle Response

- **`parallel` / `all` / `yes` (when a group was offered)**: Call the Skill tool with `flowstate:parallel` and the group's task IDs
- **Single ID or number** (top pick, group member, or any alternative): call the Skill tool with `flowstate:start-task` and that ID; it moves the task to active and begins implementation
- **Comma-separated IDs**: Call the Skill tool with `flowstate:parallel` and those IDs
- **Question about a task**: Answer it, leaving every task where it is; the user can reply with an ID afterwards
- **"no" / silence / unrelated**: end here; the user re-invokes when ready

Done when: one of the five branches above has run.

## Edge Cases

- **All blocked**: Show blockers, suggest resolving or `/flowstate:add-task`
- **No pending tasks, but pending ideas exist**: list the top 3 ideas (ID, title, complexity, created) and ask for an idea ID to review, or suggest `/flowstate:add-task`. If the user picks an idea, tell the user to run `/flowstate:review-idea <ID>`; review keeps a human in the loop for scoping decisions.
- **No pending tasks and no pending ideas**: Suggest `/flowstate:add-task` or `/flowstate:idea`
