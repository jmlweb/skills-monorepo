<div align="center">

# 🌊 Flowstate

**Backlog management for [Claude Code](https://code.claude.com/docs) — tasks, ideas, reports, and learnings, all in plain markdown.**

No external services. No databases. Just files and Git.

[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

</div>

---

## ✨ What is Flowstate?

Flowstate adds a structured, file-based backlog to any project. Everything lives in a `.backlog/` directory that you can read, edit, and commit alongside your code. Claude understands the full system and manages the lifecycle end to end: **triage → idea → implement → learn**.

```
.backlog/
├── tasks/          # pending → active → complete
├── ideas/          # pending → approved/discarded
├── reports/        # pending → triaged/discarded
└── learnings/      # searchable knowledge base
```

---

## 🚀 Quick start

### 1. Install

```bash
# From the marketplace (recommended)
claude plugin marketplace add jmlweb/skills-monorepo
claude plugin install flowstate@jmlweb
```

### 2. Initialize your backlog

```
/flowstate:setup
```

### 3. Start working

```
/flowstate:add-task                   # add your first task
/flowstate:start-task TSK-001         # start working on it
# ... do the work ...
/flowstate:complete-task TSK-001      # mark it done
/flowstate:overview                   # see the big picture
```

That's it. You're managing a backlog. 🎉

![Running /flowstate:overview to see pending and active tasks in a Claude Code session](docs/media/overview.gif)

---

## 📦 Installation

<details>
<summary><strong>🏪 Marketplace (recommended)</strong></summary>

```bash
claude plugin marketplace add jmlweb/skills-monorepo
claude plugin install flowstate@jmlweb
```

</details>

<details>
<summary><strong>👥 Team setup</strong></summary>

Add the marketplace to your project's `.claude/settings.json` so everyone has access:

```json
{
  "extraKnownMarketplaces": ["jmlweb/skills-monorepo"]
}
```

Then each team member runs:

```bash
claude plugin install flowstate@jmlweb
```

</details>

<details>
<summary><strong>🔧 Manual installation</strong></summary>

No build step needed — `dist/` ships pre-built.

```bash
git clone https://github.com/jmlweb/skills-monorepo.git
# then point Claude Code at the plugin subdirectory:
claude --plugin-dir ./skills-monorepo/plugins/flowstate
```

Or as a submodule:

```bash
git submodule add https://github.com/jmlweb/skills-monorepo.git .claude/skills-monorepo
```

</details>

<details>
<summary><strong>🧪 Local development</strong></summary>

```bash
claude --plugin-dir ./skills-monorepo/plugins/flowstate
```

Use `/reload-plugins` after making changes.

</details>

---

## 📋 Commands

> 🙋 = **you run it** — Claude never fires these on its own. Everything else Claude can also reach for when you say things like *"add a task"*, *"what's next?"* or *"I'm done with TSK-004"*.

### Core

| Command | Description |
|---------|-------------|
| 🙋 `/flowstate:setup` | Create the backlog (`.backlog/` by default, a [private location](#-private-backlog), or [GitHub Issues](#-github-mode)). Safe to re-run |
| 🙋 `/flowstate:kickstart [description]` | New project? Grills the idea, then evaluates it honestly: is the need real, what already covers it, does it work for your goal, and what is the riskiest assumption. Drafts ADRs, `AGENTS.md` and an overview, has an independent agent review them, then seeds tasks that start by testing that assumption. Creates the backlog if missing and never overwrites existing files |
| 🙋 `/flowstate:guide [situation]` | Not sure what to run? Maps the commands into flows and names the next one |
| `/flowstate:overview` | Stats, active work, and health warnings at a glance |

### 📝 Tasks

| Command | Description |
|---------|-------------|
| `/flowstate:add-task` | Groom a request into a task: one round of proposals (title, criteria, priority, tags, dependencies) where *"yes"* accepts all |
| `/flowstate:next-task` | Recommends what to start — scored by priority, unblocked status and what it unblocks. Labels each row Automatable, Needs review or Blocked, and suggests a parallel-safe group of up to 3 Automatable tasks when they don't overlap |
| `/flowstate:start-task` | Pending → active. Surfaces relevant learnings, active tasks and known bugs first. Given a description instead of an ID, it creates the task and starts it in one step |
| `/flowstate:log-progress` | Dated progress entries + ticks criteria **with evidence**. Handy before `/clear` |
| `/flowstate:complete-task` | Re-runs the evidence for every ticked criterion, extracts learnings, then moves the task to done |
| `/flowstate:block-task` | Block a task with a documented reason; suggests alternatives |
| `/flowstate:check-task` | Does the declared status match the code? One task or the whole backlog |
| `/flowstate:parallel` | Run independent tasks side by side in isolated git worktrees. Resumes an interrupted run from the active tasks and leftover worktrees before starting new ones |
| 🙋 `/flowstate:groom-tasks [--tag t] [--priority P]` | Review open tasks against the code: one table of priority, spec and obsolescence proposals with evidence, then apply only the rows you approve. Never deletes a task |
| 🙋 `/flowstate:condense-tasks` | Shrink completed task files (drop notes, trim the log, compress prose). Runs in an isolated subagent so the loop stays out of your context |

![Asking /flowstate:next-task what to start and getting a parallel-safe pair](docs/media/next-task.gif)

### 🗺️ Ideas

| Command | Description |
|---------|-------------|
| `/flowstate:idea` | Design before you code: asks the open questions in rounds, explores the codebase, writes an implementation plan |
| 🙋 `/flowstate:review-idea` | Review every pending idea in order, or one by ID: approve it (becomes a task), discard it, or revise it |

### 🐛 Reports

| Command | Description |
|---------|-------------|
| `/flowstate:report` | File a structured bug, finding, or security issue |
| 🙋 `/flowstate:triage-report` | Triage every pending report in severity order, or one by ID: turn it into a task, discard it, or ask for more info |

### 💡 Learnings

| Command | Description |
|---------|-------------|
| `/flowstate:add-learning` | Record a non-obvious insight discovered while working. The CLI refuses a learning whose title repeats an existing one, so the same lesson is updated instead of filed twice |
| `/flowstate:learnings` | Browse and search past insights |
| 🙋 `/flowstate:condense-learnings` | Dedupe, normalize tags, archive stale entries (with how often each learning was actually surfaced as evidence), compress the rest. Runs in an isolated subagent |
| 🙋 `/flowstate:retro` | Review a session, rank its mistakes, and file approved fixes as check tasks, `AGENTS.md` proposals, or learnings |

### 🌐 Shared learnings

Learnings are the one thing worth carrying across projects: tooling footguns, Claude Code quirks, testing patterns. Flowstate keeps a user-level registry of every backlog it touches (`$XDG_CONFIG_HOME/flowstate/backlogs`, falling back to `~/.config/flowstate/backlogs`). `learning-search` and `learning-list` read the active learnings of the other registered backlogs too. Shared reads are read-only; tasks, ideas and reports never leave their backlog.

On by default. Each result carries a `source`: `local`, or the name of the project it came from. Skills that add or dedupe learnings (`add-learning`, `complete-task`, `retro`, `condense-learnings`) search the local backlog only, so a learning from another project is never edited or archived by mistake. Pass `--scope local` to any search to get the same restriction.

> **Privacy:** a learning written in a client project becomes visible to every other project on this machine that flowstate has touched. Opt out in any project that handles client work.

To opt out, set `FLOWSTATE_SHARED=off` in `.claude/settings.local.json`, or in `~/.claude/settings.json` for every project:

```json
{ "env": { "FLOWSTATE_SHARED": "off" } }
```

A registered backlog that has moved or been unmounted is skipped with a warning on stderr, and its entry stays in the registry. Backlogs in temp directories and agent worktrees (`.claude/worktrees/`) are never registered. To forget entries that are gone, run `flowstate registry-prune` with every disk mounted (`--dry-run true` lists them first).

### 📈 Do learnings get used?

Every time a learning reaches a session, flowstate appends one line to a user-level log (`$XDG_CONFIG_HOME/flowstate/usage.jsonl`, falling back to `~/.config/flowstate/usage.jsonl`): the date, the backlog, the learning ID, and whether a search or a failed command surfaced it. Nothing else is recorded, and nothing leaves the machine. `flowstate learning-usage` lists every active learning with its counts, least used first, and `/flowstate:condense-learnings` reads it before archiving anything.

To turn the log off, set `FLOWSTATE_USAGE=off` the same way as `FLOWSTATE_SHARED` above.

---

## 🧠 Smart features

### 🔮 Context-aware skills

Skills that involve starting or planning work automatically load relevant context before acting:

- **Learnings** — retrieved via deterministic CLI search (scored by tag match + keyword relevance)
- **Active tasks** — to spot conflicts and overlaps
- **Pending reports** — known bugs in scope

If nothing relevant is found, the skill proceeds silently. The goal is **zero-effort awareness** — the backlog informs the work automatically.

> Affected skills: `start-task`, `next-task`, `idea`, `parallel`

### 🤖 Proactive behavior

Claude suggests Flowstate commands when relevant — you don't always need to invoke them manually:

| Situation | Claude suggests |
|-----------|-----------------|
| 🐛 Discovers a bug while working | `/flowstate:report` |
| 💡 Learns something non-obvious | `/flowstate:add-learning` |
| 🏗️ Starting a complex feature | `/flowstate:idea` |
| ✅ Finishes work on a task | `/flowstate:complete-task` |
| 📖 Before starting work | Reads learnings to avoid past mistakes |

### 🗣️ Questions in rounds, not one by one

`idea` and `add-task` ask everything that is open **in a single round**. Each question comes with a recommended answer, so replying *"yes"* accepts the lot; override one with `Q2: P2`. Facts the repo can answer are looked up, never asked.

![Grooming a task with /flowstate:add-task and accepting every proposal with yes](docs/media/add-task.gif)

### 🧾 Done means proven

Ticking an acceptance criterion records *how you know*:

```markdown
- [x] 2. Token refresh works within the expiry window
      — evidence: pnpm test auth → exit 0 (2026-04-05)
```

`complete-task` **re-runs** command-type evidence fresh and flags anything unticked, unproven, or now failing before it lets the task move to done.

### 🪝 Hooks

| When | What happens |
|------|--------------|
| A session starts in a project with a backlog (`SessionStart`) | Claude is told the backlog's counts and reminded to capture non-obvious discoveries. Silent in projects without a backlog |
| Any Bash command exits non-zero (`PostToolUseFailure`) | If the command and its error match a learning already in the backlog, Claude is shown that learning's ID, title and file, so a known problem is read instead of rediscovered |
| A test command (`vitest`, `jest`, `pytest`, `pnpm test`…) fails and no learning matches | Claude is nudged to consider `/flowstate:report` |
| Before a `git commit` while tasks are active (`PreToolUse`) | Claude sees the active tasks and considers `/flowstate:complete-task` |

> Hooks need `jq` on your `PATH`. All of them add context to Claude's conversation and never block the tool call. The learning match is deliberately strict (most of the error's distinctive words must appear in one learning, including its title or tags), so an everyday `No such file` stays quiet. In [GitHub mode](#-github-mode) the commit reminder asks the CLI for the active issues and stays silent if `gh` cannot answer.

### ⚡ Parallel execution

Run independent tasks simultaneously in isolated git worktrees:

```
/flowstate:parallel TSK-004,TSK-005,TSK-006
```

Each subagent works in isolation. Overlap detection prevents conflicts. Results are collected when all tasks finish.

**Interrupted?** Run `/flowstate:parallel` again. There is no checkpoint file: the skill reads the active tasks and `git worktree list`, matches each leftover worktree to its task through the `chore: start TSK-NNN` marker commit every subagent makes first, and classifies it as merged, unmerged commits, uncommitted changes or marker-only. You choose per task — merge, relaunch, or return it to pending — and nothing is removed without your approval. Worktrees that match no task (another session's, or detached) are listed with their `git status --short` and left alone.

---

## 🔄 The workflow loop

```mermaid
flowchart TD
    INIT["/flowstate:setup"] --> ADD
    KICK["/flowstate:kickstart"] -- "evaluate, ADRs, review, seed tasks" --> NEXT

    subgraph Idea
        PLAN["/flowstate:idea"] --> REVIEW["/flowstate:review-idea"]
        REVIEW -- approve --> ADD
        REVIEW -- discard --> PLAN
    end

    subgraph Work
        ADD["/flowstate:add-task"] --> NEXT["/flowstate:next-task"]
        NEXT --> START["/flowstate:start-task"]
        START --> IMPL["implement"]
        IMPL -. "as you go" .-> LOG["/flowstate:log-progress"]
        LOG -.-> IMPL
        IMPL --> DONE["/flowstate:complete-task"]
        DONE -. "learnings extracted" .-> LEARN["/flowstate:add-learning"]
        DONE --> NEXT
    end

    subgraph Issues
        BUG["bug found"] --> REPORT["/flowstate:report"]
        REPORT --> TRIAGE["/flowstate:triage-report"]
        TRIAGE -- "convert to task" --> ADD
    end

    DONE -. "after a rough session" .-> RETRO["/flowstate:retro"]
    START -. "blocked?" .-> BLOCK["/flowstate:block-task"]
    BLOCK -. "resolved" .-> START
```

### Task lifecycle

```mermaid
stateDiagram-v2
    [*] --> pending : created
    pending --> active : /start-task
    active --> active : /log-progress
    active --> complete : /complete-task
    active --> blocked : /block-task
    blocked --> active : unblocked
    complete --> [*]
```

### 🧭 Lost? Ask the guide

`/flowstate:guide` prints the map above in text form. Give it a situation (*"I found a bug"*, *"I have a vague idea"*) and it names the exact command to run next.

---

<details>
<summary><h2>🏗️ Technical details</h2></summary>

### Architecture

```
flowstate/
├── .claude-plugin/
│   └── plugin.json           # plugin manifest
├── skills/                   # 22 slash commands (SKILL.md each)
├── agents/                   # kickstart-reviewer, read-only reviewer for /flowstate:kickstart
├── shared/                   # prose shared by skills (grilling, templates)
├── hooks/
│   ├── hooks.json            # event handlers
│   ├── session-start.sh      # backlog counts + capture reminder
│   ├── on-bash-failure.sh    # names the learning a failure matches
│   └── pre-commit-reminder.sh
├── src/                      # TypeScript source
│   ├── bin/flowstate.ts      # CLI entry point
│   ├── commands/             # CRUD operations
│   └── core/                 # types, frontmatter, paths, etc.
├── dist/                     # pre-built JS (ships with the plugin)
├── references/               # templates and docs
├── SKILL.md                  # plugin-level context for Claude
└── README.md
```

The plugin follows a clear separation of concerns:

- **Skills** (markdown) handle orchestration — they tell Claude *what* to do
- **CLI** (TypeScript) handles mutations — it *does* the file operations deterministically (or the `gh` calls, in [GitHub mode](#-github-mode); skills never call `gh` themselves)
- **Hooks** handle proactive triggers — they fire on session start, failed commands and commits

```mermaid
flowchart LR
    U([You]) -- "/flowstate:..." --> S[Skill]
    S -- reads/analyzes --> B[(.backlog/)]
    S -- mutations --> CLI[CLI tool]
    CLI -- creates/moves/updates --> B
    C([Claude]) -. "proactive suggestions" .-> S
```

### Backlog structure

```
.backlog/
├── tasks/
│   ├── pending/              # TSK-001-add-auth.md
│   ├── active/               # TSK-003-fix-pagination.md
│   ├── complete/             # TSK-002-setup-ci.md
│   └── index.md              # auto-generated stats
├── ideas/
│   ├── pending/              # PLN-001-api-redesign.md
│   └── complete/
├── reports/
│   ├── pending/              # RPT-001-memory-leak.md
│   └── complete/
└── learnings/
    ├── index.md              # searchable index
    └── LRN-001-cache-gotcha/ # individual entries
        └── index.md
```

Every file uses YAML frontmatter for metadata and markdown for content:

```markdown
---
id: TSK-001
title: Add user authentication
status: pending
priority: P2
tags: [backend, auth]
created: 2026-04-05
depends-on: []
---

# Add user authentication

## Description
Implement JWT-based auth for the API.

## Acceptance Criteria
- [ ] Login endpoint returns a valid JWT
- [ ] Protected routes reject unauthenticated requests
- [ ] Token refresh works within the expiry window
```

### ID format

| Type | Format | Example |
|------|--------|---------|
| Task | `TSK-XXX` | `TSK-001` |
| Idea | `PLN-XXX` | `PLN-003` |
| Report | `RPT-XXX` | `RPT-007` |
| Learning | `LRN-XXX` | `LRN-002` |

### Priority levels

| Level | Meaning |
|-------|---------|
| **P1** 🔴 | Critical — blocking other work |
| **P2** 🟠 | High — do next |
| **P3** 🟡 | Normal backlog |
| **P4** 🟢 | Nice to have |

### Context loading flow

```mermaid
flowchart LR
    S["/flowstate:start-task TSK-005"] --> CL{Context loader}
    CL --> L["Learnings<br/><i>CLI search by tags + keywords</i>"]
    CL --> A["Active tasks<br/><i>spot conflicts</i>"]
    CL --> R["Pending reports<br/><i>known bugs in scope</i>"]
    L & A & R --> SK["Skill proceeds<br/>with full awareness"]
```

### CLI reference

The skills shell out to a small CLI (`dist/bin/flowstate.js`). Run `flowstate --help` for the full command list, or `flowstate <command> --help` for per-command usage. A few flags worth knowing:

| Command | Flag | Default | Notes |
|---------|------|---------|-------|
| `learning-list` | `--status <active\|archived\|superseded\|all>` | `active` | Filter by learning status. Active-only by default — archived and superseded entries stay out of the list unless asked for |
| `learning-list` | `--include-archived true` | `false` | Alias for `--status all`. Surfaces archived and superseded entries alongside active ones |
| `learning-list` | `--all true` | `false` | Legacy alias for `--include-archived` / `--status all` (kept for backwards compatibility) |
| `learning-search` | `--tags t1,t2` | — | Comma-separated tag filter. Matches only active learnings |
| `learning-search` | `--query <text>` | — | Keyword search across title and body, scored deterministically |
| `learning-search` | `--scope <local\|all>` | `all` | `local` reads this backlog only. `all` also reads registered sibling backlogs; each result carries `backlog` (path) and `source` (last text column) |
| `learning-list` | `--scope <local\|all>` | `all` | Same meaning as for `learning-search` |
| `learning-create` | `--force true` | `false` | Without it, a title that shares half or more of its words (and at least three) with an active learning exits 1 and names the duplicate. Weaker matches come back under `similar` |
| `learning-match` | `--text <text\|->` | — | Returns the learning that explains a failure text, or nothing. `-` reads stdin; the failure hook uses it |
| `learning-usage` | — | — | Per-learning `surfaced` / `matched` counts and `lastSurfaced`, least used first |
| `registry-prune` | `--dry-run true` | `false` | Drops missing, temporary and repeated backlogs from the shared registry. Works from any directory |
| `task-update` | `--evidence '{"2":"pnpm test → exit 0"}'` | — | JSON object keyed by criterion number; written as an inline `— evidence: … (date)` suffix. Every key must also be in `--check` |
| `task-move` | `--to complete` | — | Reports ticked criteria without evidence (`unverifiedCriteria` in `--json true`). Warning only; exit code stays 0 |

```bash
node dist/bin/flowstate.js learning-list --include-archived true   # active + archived + superseded
```

The `learning-search` command always operates on active learnings — archived entries are excluded from skill auto-loads (used by `start-task`, `next-task`, `idea`, `parallel`) so stale insights don't surface as live context.

### 🔒 Private backlog

Want the backlog out of version control without touching `.gitignore`? Create it somewhere git never tracks and point flowstate at it:

```bash
node dist/bin/flowstate.js setup --private          # <common-git-dir>/flowstate, shared by all worktrees
node dist/bin/flowstate.js setup --dir /abs/path    # or any directory you like
```

### 🐙 GitHub mode

Prefer your tasks, ideas and reports as GitHub Issues (assignees, PR links, notifications, no `chore(backlog)` commits)? Opt in per project; learnings stay in `.backlog/learnings/` so they keep being shared across projects.

```
/flowstate:setup
```

Answer **GitHub** when asked where the backlog lives, or run the CLI yourself:

```bash
node dist/bin/flowstate.js setup --github                      # repo from the checkout's remote
node dist/bin/flowstate.js setup --github --repo owner/name    # or name it
```

It needs the [`gh` CLI](https://cli.github.com) logged in (`gh auth status`) with write access to the repository. It creates the labels, creates only `.backlog/learnings/`, and prints the snippet to merge into `.claude/settings.local.json`:

```json
{ "env": { "FLOWSTATE_BACKEND": "github" } }
```

From then on every skill and CLI command works the same, backed by issues:

| In files | On GitHub |
|----------|-----------|
| `TSK-051` from a counter | `TSK-051` is issue **#51**, so numbers are shared with ideas, reports and PRs and are not contiguous per type |
| `tasks/pending` → `active` → `complete` | open → open with `status:active` → closed |
| `status: blocked` | `status:blocked` label; a blocked task that was never started still counts as pending |
| approved / discarded idea, triaged / discarded report | closed with exactly one `status:approved`, `status:discarded` or `status:triaged` label; anything else is reported by `task-doctor`, never guessed |
| priority and tags in frontmatter | `P1`…`P4` and tag labels (created on first use) |
| the rest of the frontmatter | a fenced ```` ```flowstate ```` block at the top of the issue body |

Good to know:

- `task-compress` and `task-condense` rewrite the issue body; the old version stays in the issue's edit history.
- `index-rebuild` has nothing to rebuild for tasks and says so; `stats` and `task-doctor` read the issues; `path` still prints the learnings directory (`--json true` adds `backend` and `repo`).
- Labels are the part humans edit by hand on github.com. Run `flowstate task-doctor` to realign them with the issue state and metadata; `--dry-run true` lists first.
- Importing an existing `.backlog/` into issues is not supported yet.
- Maintainers: `pnpm sandbox:github-backend --repo owner/name` runs the full lifecycle on a throwaway repository (it leaves closed issues behind). The test suite uses a stub `gh` and never touches the network.

`setup` prints a snippet; merge it into the git-ignored `.claude/settings.local.json` and restart the session:

```json
{ "env": { "FLOWSTATE_BACKLOG_DIR": "/abs/path/to/backlog" } }
```

How the backlog is found, in order:

1. `FLOWSTATE_BACKLOG_DIR` — use an **absolute** path. A relative value is resolved against the project root (nearest ancestor with `.git` or `.backlog`), never `CLAUDE_PROJECT_DIR`. A configured directory that does not exist is an error, not an empty backlog.
2. The nearest `.backlog/` walking up from the current directory.

Check what flowstate sees with `node dist/bin/flowstate.js path` (add `--json true` for the source). Whether Claude Code's settings `env` reaches Bash tool calls and hooks is documented only indirectly, so verify it once in a real session with `echo $FLOWSTATE_BACKLOG_DIR`. In parallel runs a private backlog needs no "start" commit and is never stale in worktrees.

### Parallel execution flow

```mermaid
flowchart TD
    P["/flowstate:parallel TSK-4,TSK-5,TSK-6"]
    P --> OV{Check file overlaps}
    OV -- "no conflicts" --> W1["Worktree 1<br/>TSK-004"]
    OV -- "no conflicts" --> W2["Worktree 2<br/>TSK-005"]
    OV -- "no conflicts" --> W3["Worktree 3<br/>TSK-006"]
    W1 --> R["Collect results"]
    W2 --> R
    W3 --> R
    OV -- "overlap detected" --> WARN["Warn and abort<br/>conflicting tasks"]
```

</details>

---

## 📄 License

MIT — see [LICENSE](LICENSE).

---

<div align="center">

Made with 🌊 by [jmlweb](https://github.com/jmlweb)

</div>
