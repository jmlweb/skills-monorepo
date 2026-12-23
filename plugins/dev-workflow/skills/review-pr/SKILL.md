---
name: review-pr
argument-hint: [PR number or URL] [--all]
description: Reviews a GitHub pull request for standards and spec fit, ending in a risk matrix and merge recommendation. Use when the user says "review PR", "review this pull request", "/review-pr", "review PR 42", "get feedback from specialized agents before merge", or pastes a GitHub PR URL. Not for stripping comments (use deslop) or explaining red CI (use ci-triage).
allowed-tools: Read, Write, Grep, Agent, Bash(gh:*), Bash(git:*), Bash(command:*)
---

# Review PR

## Arguments

`$ARGUMENTS` (optional):

- `/review-pr` — current branch's PR
- `/review-pr 123` — by number
- `/review-pr <url>` — by full GitHub URL
- `--all` — also show Nice to Have and Info findings (default shows Critical, Must Fix, Should Fix)

## Prerequisites

`command -v gh` → `gh auth status` → `gh repo view`. If any fails, tell the user (install `gh` or run `gh auth login`) and stop.

Done when: all three commands exit 0.

## Workflow

### 1. Fetch PR

Resolve the PR from argument, current branch (`gh pr view`), or ask. Then:

```bash
gh pr view <id> --json number,title,author,headRefName,baseRefName,state,isDraft,mergeable,url,additions,deletions,files,body,commits
gh pr diff <id>
gh pr checks <id>
```

Run those in parallel. Check out the branch only when local inspection needs it and you are not already on it. If `isDraft` is true or `state` is `MERGED`, warn and ask before continuing.

Done when: metadata, diff and checks are held, and the user has answered any draft/merged warning.

### 2. Size & categorize

From the diff stats, classify:

- **Size**: Small (<50 lines / 1 file), Medium (50–200 / 2–5), Large (200–500 / 6–15), XLarge (>500 or >15)
- **Areas touched**: frontend / backend / infra / docs / tests / config

For XLarge, suggest splitting before reviewing in depth.

Done when: size and areas are stated.

### 3. Dispatch reviewers (parallel)

Each reviewer is a `general-purpose` Agent with `model: "sonnet"` (an unpinned model inherits the caller's), all dispatched in one message. One reviewer per lens the diff calls for:

- **Code** (always) — conventions, types, exports, error handling, naming. Checklist section `Code Quality`, plus the full `${CLAUDE_PLUGIN_ROOT}/skills/review-pr/assets/smells.md`, so its findings cover repo rules and the smell baseline.
- **Security** — the diff touches auth/authorization, sensitive data, env vars, DB queries, file uploads, payments or CORS/CSP. Section `Security`; apply OWASP Top 10.
- **Tests** — new user-facing flows, API endpoints or UI changes that need integration/E2E coverage. Section `Testing`.
- **Architecture** — new app or service structure, a state-management migration or a schema overhaul. Section `Performance`, plus fit with the existing structure.

A subagent sees nothing of this skill, so each prompt carries the diff, the lens, and the pasted text of its section and of `Finding format` from `${CLAUDE_PLUGIN_ROOT}/skills/review-pr/assets/checklists.md`. Findings come back one per line, `path:line: <severity>: <finding>`, severity one of Critical, Must Fix, Should Fix, Nice to Have, Info. If an agent fails, continue with the rest and note the gap.

**Spec axis (general-purpose agent).** Judge whether the diff does what the originating task asked, separately from Standards. Find the spec in this order and stop at the first hit:

1. **Task/report ID** (`TSK-\d+` or `RPT-\d+`) in the branch name, PR title, PR body, or commit messages (`body` and `commits` from Step 1).
2. **Local task file** `.backlog/tasks/{pending,active,complete}/<ID>*.md`, only when `.backlog/` exists. The PR branch may not be checked out, so a missing file falls through to the next source.
3. **PR body or linked GitHub issue** (`gh issue view <n> --json title,body`): the acceptance criteria or requirements section.
4. **Nothing found** → skip the Spec axis and write "no spec available" in the report.

Dispatch one more `general-purpose` Agent with `model: "sonnet"`, in the same message as the reviewers, with the spec text, the diff, and `${CLAUDE_PLUGIN_ROOT}/skills/review-pr/assets/spec-brief.md` pasted into the prompt. It returns lines in the same `path:line: <severity>: <finding>` format, each quoting the criterion. If it fails, note the gap. The spec source works without flowstate installed.

Done when: every dispatched agent has returned findings or a noted gap.

### 4. Aggregate

1. Collect every agent's finding lines. Standards findings (the Code, Security, Tests and Architecture reviewers) and Spec findings stay in separate axes. Number them globally in order across both axes, `#1`, `#2`, … (numbers stay stable across agents, axes and filters).
2. Fill `${CLAUDE_PLUGIN_ROOT}/skills/review-pr/assets/report-template.md` with all findings, the CI check result, and the risk matrix. Keep finding text verbatim. Write the full, unfiltered report to `review.md` in the current directory (temporary file, left uncommitted).
3. Show the user each axis filtered to Critical, Must Fix and Should Fix; with `--all`, include Nice to Have and Info. Each axis keeps its own summary naming its worst finding; the axes are never merged or re-ranked against each other. Tell the user the full report is in `review.md`.

CI: ✅ all green → proceed. ⏳ pending → note. ❌ failed → flag as merge blocker.

Done when: `review.md` exists and the filtered report is shown.

### 5. Post

1. Ask the user which finding numbers to post (or none), and the verdict: approve / request changes / comment / show again. On "none", print `Review kept local: review.md` and stop.
2. Print the exact review that will be posted: verdict, summary body, and each selected `path:line` comment. Wait for an explicit go-ahead; edit and re-show on request.
3. Post one review with the PR head SHA (`gh pr view <id> --json headRefOid`):

```bash
gh api repos/{owner}/{repo}/pulls/<n>/reviews --method POST --input - <<'JSON'
{"commit_id":"<head sha>","event":"APPROVE|REQUEST_CHANGES|COMMENT","body":"<summary>",
 "comments":[{"path":"<path>","line":<line>,"side":"RIGHT","body":"<one-line finding>"}]}
JSON
```

4. On HTTP 422 (line not in the diff), move the failing findings into `body` as `path:line: <finding>` bullets and repost.

Done when: the API returned the review URL and it is printed, or the user chose "none".

## Errors

- **PR not found** → re-check id, repo access, `gh auth status`
- **Rate limited** → wait or use a PAT
