---
id: LRN-078
title: Turbo fails with Exec format error when the pinned pnpm binary is an install placeholder
status: archived
tags: [pnpm, turbo, tooling]
task: TSK-103
created: 2026-12-22
---

`pnpm build` and `pnpm test` can fail in milliseconds with `Exec format error (os error 8)` for every package, before any script runs.

Cause: `packageManager` makes the global pnpm switch to the pinned version from its tool cache. When that version's install script did not run, its `bin/pnpm` is still a text placeholder without a shebang. The outer pnpm puts that directory first on PATH, so turbo spawns the placeholder.

Workaround: run `node_modules/.bin/turbo run build test test:scripts typecheck` directly. PATH then resolves to the working global pnpm launcher. The lasting fix is to reinstall that pnpm version in the tool cache; nothing in this repo needs to change.
