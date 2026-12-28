---
id: LRN-075
title: pnpm build via turbo can fail locally with Exec format error; build per plugin with tsc
status: archived
tags: [tooling, build, turbo]
task: TSK-097
created: 2026-12-10
---

On the hustle Linux box, `pnpm build`, `pnpm test` and the pre-commit hook (`pnpm turbo run build`) failed with "unable to spawn child process: Exec format error (os error 8)". Cause: `pnpm` run prepends `~/.local/share/pnpm/.tools/pnpm/12.22.0/bin` to PATH, and the `pnpm` file there is plain text with no shebang, so turbo cannot exec it when it spawns package scripts. The repo is fine. Workaround: run `./node_modules/.bin/turbo run build typecheck test test:scripts` directly (all tasks pass), confirm `dist/` has no further diff, then commit.
