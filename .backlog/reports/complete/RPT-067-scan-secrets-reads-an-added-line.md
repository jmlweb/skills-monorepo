---
id: RPT-067
title: scan-secrets reads an added line that starts with ++ as a file header and skips secrets
type: security
severity: medium
status: triaged
created: 2026-12-31
triaged: 2026-12-31
task-id: TSK-122
---

## Observed

`scanDiff` treats every diff line that starts with `+++ ` as a file header (`plugins/dev-workflow/src/commands/scan-secrets.ts:85`), including lines inside a hunk. Git prefixes an added line with `+`, so added content that starts with `++ ` arrives as `+++ ...` and is never scanned. It also replaces `currentFile`:

- the line itself is skipped, whatever secret it holds
- `++ /dev/null` clears `currentFile`, so every later added line of that file is skipped too
- any other text becomes the file name of later findings, and their line number is one too low

`commit-basics.md` and `open-pr` run this scan as the gate before a commit or a PR.

## Reproduction

In a scratch repository, stage one file at a time and run `dev-workflow scan-secrets`:

```text
a.txt:  ++ password = "hunter2hunter2"
        -> No secrets detected in staged changes. (exit 0)

b.txt:  x
        ++ i;
        password = "hunter2hunter2"
        -> [secret-pattern] hardcoded password — i;:2 (exit 1; the real location is b.txt:3)

c.txt:  x
        ++ /dev/null
        password = "hunter2hunter2"
        -> No secrets detected in staged changes. (exit 0)
```

Observed on main at 55a54f2.

## Expected

All three files report the password under their own name and real line number, with exit 1.

## Suggested Fix

Recognise `+++ ` and `--- ` as headers only between a `diff --git` line and the first `@@` of that file. Inside a hunk, every line that starts with `+` is added content.
