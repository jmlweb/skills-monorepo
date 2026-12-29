---
name: learnings
description: Searches and displays past learnings. Use when the user says "check learnings", "what did we learn about", "search knowledge", or "show learnings". Not for capturing a new insight (use add-learning).
argument-hint: [search term or tag]
allowed-tools: [Read, "Bash(node:*)", Glob]
model: haiku
---

# Browse Learnings

## Arguments

Search term (optional): $ARGUMENTS

## Prerequisites

Resolve the backlog directory: run `node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" path` and call its output `{{BACKLOG}}` (it errors when no backlog exists). Verify `{{BACKLOG}}/learnings/` exists. Start every CLI command with `node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js"`, with no variable assignment or `cd` before it: permission rules match the start of the command. Rewrite a denied call that was in any other form; if it was already in this form, stop and tell the user.

## Workflow

### 1. Search or Browse

**If `$ARGUMENTS` provided** — go straight to the CLI search, leaving `index.md` unread:

```bash
node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" learning-search --query "{{SEARCH_TERM}}" --limit 10 --json true
```

Phrase `{{SEARCH_TERM}}` without `"`, `$` or backticks: it sits inside double quotes.

- **Exactly 1 result** → skip the table; jump directly to Step 2 (Drill Down) and display the full document.
- **Multiple results** → present:

  ```
  ## Search Results for "{{TERM}}"

  | ID | Title | Tags | Score | Date | Source |
  |----|-------|------|-------|------|--------|

  Enter a learning ID to read the full document.
  ```

- **Zero results** → say so and suggest broadening the search or running without arguments.

**If no `$ARGUMENTS`** — read `{{BACKLOG}}/learnings/index.md` and display:

```

## Learnings Index ({{N}} entries)

| ID | Title | Tags | Status | Date |
|----|-------|------|--------|------|

Enter a learning ID to read the full document, or a search term to filter.
```

Done when: a result table, a single document, or the index table is displayed.

### 2. Drill Down

When the user selects a learning ID (or when a single search result auto-opened); if that ID appears under more than one `source` (each backlog numbers its own LRN-001), ask which source to open first:

- Read the full `LRN-XXX-slug/index.md` (under the result's `backlog` path when its `source` is not `local`; never edit it)
- Display the content
- List attachments in the directory

```
## LRN-{{ID}}: {{TITLE}}

### Context
...

### Insight
...

### Application
...

### Attachments
- screenshot.png
```

Done when: the full learning body is displayed, or no ID was selected.

## Usage Tips

- Results whose `source` is not `local` belong to another project: read them from their `backlog` path, never edit or archive them.
- `learning-search` only returns active learnings — archived and superseded entries are excluded so stale insights don't surface as live context
- To browse archived entries explicitly, run `learning-list --status archived` (or `--include-archived true` for active + archived + superseded)
