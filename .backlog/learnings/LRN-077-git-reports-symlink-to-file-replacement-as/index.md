---
id: LRN-077
title: git reports symlink-to-file replacement as T, not M
status: active
tags: [dev-workflow, security, git]
task: TSK-099
created: 2026-12-16
---

Replacing a tracked symlink with a regular file (or the reverse) is status T (type change) in git diff, not M. Any --diff-filter that lists ACMR but omits T silently drops the path from both --name-only and the patch output, so content scans miss it. In a temp-repo test, create the link with fs.symlink, commit, then unlink and write the regular file before `git add`.

Also: `pnpm build` (turbo) failed in the maintainer sandbox with "Exec format error (os error 8)" when spawning tasks; running `pnpm run build` (tsc) inside the plugin dir works and is what the pre-commit hook needs.
