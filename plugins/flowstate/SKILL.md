---
name: flowstate
description: Explains the flowstate backlog layout, ID formats and the full CLI command table, for backlog operations no dedicated skill covers. Use when the user asks "where is the backlog stored", "which flowstate command does this", "rebuild the backlog index", or "what does a PLN or RPT ID mean", or when a project with a .backlog/ directory needs a raw CLI call. Not for adding, starting or finishing a task (use add-task, start-task, complete-task) or a status summary (use overview).
version: 2.20.1
---

# Flowstate - Backlog Management System

This project uses **Flowstate** for backlog management. All data lives in `.backlog/` by default, or in the directory named by `FLOWSTATE_BACKLOG_DIR` (private backlog). Get the resolved directory from `flowstate path`.

**Backend.** With `FLOWSTATE_BACKEND=github` (set by `setup --github`), tasks, ideas and reports are GitHub Issues of the project's repository (`FLOWSTATE_GITHUB_REPO`, else the checkout's remote): the ID is the issue number (`TSK-051` is #51), labels carry type, status and priority, and the rest of the frontmatter sits in a fenced `flowstate` block at the top of the body. Only `learnings/` stays in the backlog directory. Every CLI command and skill below works the same in both modes; the CLI is the only thing that calls `gh`. `flowstate path --json true` shows `backend` and `repo`.

## Structure

```
.backlog/
├── ideas/pending/         # Implementation ideas awaiting review
├── ideas/complete/        # Approved or discarded ideas
├── reports/pending/       # Reports awaiting triage
├── reports/complete/      # Processed reports
├── tasks/pending/         # Tasks to do
├── tasks/active/          # Tasks in progress (multiple allowed)
├── tasks/complete/        # Completed tasks
├── tasks/index.md         # Task index with stats
├── learnings/index.md     # Learnings index
└── learnings/LRN-XXX-*/   # Individual learning directories
```

## CLI Tool

Flowstate includes a CLI for deterministic CRUD operations. Invoke it directly:

```bash
node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js" <command> [options]
```

All commands support `--json true` for structured output. Use `--body -` to pipe content via stdin.

In the table below, `flowstate` is shorthand for `node "${CLAUDE_PLUGIN_ROOT}/dist/bin/flowstate.js"`.

Never store `node <path>` in a shell variable and run `$F ...`: zsh does not word-split unquoted variables, so it looks for one file named `node /…` and fails with ENOENT. Write the full command each time, or store only the path and run `node "$F" ...`.

### CLI Commands

| Command | Description |
|---------|-------------|
| `flowstate setup --project-name <name> [--dir <path> \| --private \| --github [--repo <owner/name>]]` | Create the backlog structure (default `.backlog/`; `--dir`/`--private` for a private backlog; `--github` for GitHub Issues: verifies `gh`, creates labels and only `learnings/`; each prints the settings snippet) |
| `flowstate path` | Print the resolved backlog directory (`--json true` adds the source, the backend and the repo) |
| `flowstate task-create --title <t> --priority <P> --tags <csv> --body -` | Create task |
| `flowstate task-move <id> --to <active\|complete\|pending>` | Move task between states |
| `flowstate task-update <id> [--set <key=value>] [--log <msg\|->] [--check <n,...>]` | Update task fields, append Progress Log bullets (`-` = stdin, one per line), tick criteria by 1-based index |
| `flowstate task-block <id> --reason <text>` | Block a task (the CLI owns `status: blocked`) |
| `flowstate task-unblock <id> --resolution <text>` | Unblock a task |
| `flowstate task-list [--status <s>] [--json true]` | List tasks |
| `flowstate task-condense <id\|--all>` | Trim Notes + middle Progress Log of complete tasks |
| `flowstate task-compress <id> --body -` | Replace complete-task body with validated compressed version |
| `flowstate task-doctor` | Reconcile task frontmatter status with folder location (GitHub mode: realign labels, list invalid closed ideas/reports) |
| `flowstate stats [--json true]` | Get backlog stats |
| `flowstate index-rebuild [--type <tasks\|learnings\|all>]` | Rebuild indexes (GitHub mode: learnings only, tasks reported as not applicable) |
| `flowstate idea-create --title <t> --complexity <c> --body -` | Create idea |
| `flowstate idea-list [--status <pending\|complete\|all>]` | List ideas (pending by default) |
| `flowstate idea-move <id> --status <approved --task-id <TSK-XXX>\|discarded>` | Move idea; `--task-id` is required with `approved`, rejected with `discarded` |
| `flowstate report-create --title <t> --type <t> --severity <s> --body -` | Create report |
| `flowstate report-list [--status <pending\|complete\|all>]` | List reports (pending by default) |
| `flowstate report-move <id> --status <triaged --task-id <TSK-XXX>\|discarded>` | Move report; `--task-id` is required with `triaged`, rejected with `discarded` |
| `flowstate learning-create --title <t> --tags <csv> --body - [--task <TSK-XXX>] [--force true]` | Create learning; exits 1 naming the duplicate when the title repeats an active one, unless forced |
| `flowstate learning-search [--tags <csv>] [--query <text>] [--limit <n>] [--scope local\|all]` | Search active learnings by tags/keywords; `all` (default) includes registered sibling backlogs |
| `flowstate learning-list [--all true] [--scope local\|all] [--json true]` | List learnings (active only by default; `all` includes sibling backlogs) |
| `flowstate learning-move <id> --to archived` | Archive a learning |
| `flowstate learning-update <id> [--title <t>] [--tags <csv>] [--body -]` | Update learning fields |
| `flowstate learning-compress <id> --body -` | Replace learning body with validated compressed version |
| `flowstate learning-match --text <text\|->` | Find the active learning that explains a failure text (command + error output); empty when none fits |
| `flowstate learning-usage` | List active learnings with how often each was surfaced or matched, least used first |
| `flowstate registry-prune [--dry-run true]` | Drop missing and temporary backlogs from the shared registry |
| `flowstate next-id <task\|idea\|report\|learning>` | Get next sequential ID (GitHub mode: learning only) |

## Available Slash Commands

| Command | Description |
|---------|-------------|
| `/flowstate:setup` | User-only: initialize the backlog in the current project, as files or GitHub Issues (uses CLI) |
| `/flowstate:guide` | User-only: map the commands into flows and name the next one to run |
| `/flowstate:kickstart` | User-only: turn a project description into an evaluation, ADRs, starter docs, a reviewed draft and first tasks |
| `/flowstate:overview` | Show backlog overview and health |
| `/flowstate:add-task` | Add a new task to the backlog |
| `/flowstate:start-task` | Start working on a task |
| `/flowstate:complete-task` | Mark a task as complete |
| `/flowstate:block-task` | Block a task with a reason |
| `/flowstate:log-progress` | Log session progress and tick met criteria |
| `/flowstate:check-task` | Verify task status vs implementation |
| `/flowstate:next-task` | Get a recommendation for what to work on next |
| `/flowstate:idea` | Generate an idea (implementation plan) |
| `/flowstate:review-idea` | User-only: review all pending ideas in order, or one by ID |
| `/flowstate:report` | File a report (bug, finding, security) |
| `/flowstate:triage-report` | User-only: triage all pending reports in order, or one by ID |
| `/flowstate:parallel` | Run multiple tasks in parallel |
| `/flowstate:groom-tasks` | User-only: review open tasks against the code and apply the approved priority, spec and obsolescence changes |
| `/flowstate:condense-tasks` | User-only: trim Notes and middle Progress Log entries from completed tasks |
| `/flowstate:add-learning` | Document an insight or lesson learned |
| `/flowstate:learnings` | Browse the learnings index |
| `/flowstate:condense-learnings` | User-only: deduplicate, archive stale entries, and normalize tags |
| `/flowstate:retro` | User-only: review a session and file its mistakes as check tasks, AGENTS.md proposals, or learnings |

## ID Format

- Tasks: `TSK-XXX` (e.g., TSK-001)
- Ideas: `PLN-XXX`
- Reports: `RPT-XXX`
- Learnings: `LRN-XXX`

## Context Loading

Skills that involve starting or planning work (`start-task`, `next-task`, `idea`, `parallel`) automatically load relevant backlog context before acting. This includes:

1. **Learnings** — filtered by tag overlap or keyword match with the task/feature being worked on. Past insights, gotchas, and proven patterns are surfaced inline so they inform decisions without the user having to remember to check.
2. **Active tasks** — listed to show current workload and spot potential overlaps or conflicts.
3. **Pending reports** — scanned for known reports related to the current scope.

This context is loaded silently; when nothing is relevant, the skill proceeds without mentioning it.

For ad-hoc browsing outside a skill workflow, use `/flowstate:learnings` to search and drill down into the full learnings index.

## Proactive Behavior

The plugin's `SessionStart` hook puts the short form of these rules into every session of a project with a backlog, and its failure hook names the learning a failed command matches. The full rules:

- When you discover a bug or issue while working, suggest `/flowstate:report`
- Before starting a complex feature whose plan should live in the backlog, suggest `/flowstate:idea`
- When completing work, check if there are active tasks that match and suggest `/flowstate:complete-task`

### Capture Learnings As They Happen

Capture discoveries the moment they surface, in auto-draft mode (no questions). Triggers:

- A fix worked and the **why** was non-obvious — surprising root cause, hidden dependency, undocumented behavior
- A first attempt failed and the failure revealed a constraint worth remembering ("X doesn't work because Y")
- You confirmed a pattern that future work in this area should reuse
- You discovered a gotcha, footgun, or counterintuitive default
- Docs or source contradict what the codebase or training data implies
- The user states a preference or rule that should outlive this conversation (route those toward `/flowstate:add-learning` even if the model would also save it as memory)

When a trigger fires, call the Skill tool with `flowstate:add-learning` immediately in auto-draft mode (it derives every field from context and links the active task; the CLI refuses a duplicate). Show the captured `LRN-XXX` inline so the user can edit or delete it. Capture without asking permission: a stale learning is cheap to delete; a missed insight is gone.

Capture only what is non-trivial; skip routine work, obvious-from-the-code facts, restatements of existing learnings (the CLI's duplicate check will catch those anyway), and anything tied only to this conversation's transient state.
