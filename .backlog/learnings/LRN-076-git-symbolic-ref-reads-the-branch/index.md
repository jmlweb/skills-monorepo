---
id: LRN-076
title: git symbolic-ref reads the branch on an unborn HEAD
status: active
tags: [git, dev-workflow]
task: TSK-098
created: 2026-12-13
---

`git rev-parse --abbrev-ref HEAD` fails before the first commit ("ambiguous argument 'HEAD'"). `git symbolic-ref --short -q HEAD` returns the branch name on an unborn branch, and exits 1 silently on a detached HEAD. Exit 128 still means a real failure (no repository), so only status 1 maps to "no branch". `git diff --cached --name-only` already works on an unborn branch, so no change was needed there.
