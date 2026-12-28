---
id: LRN-042
title: Stray package.json or lockfile in a parent dir breaks the suite
status: active
tags: [testing, tooling, vitest]
task: TSK-056
created: 2026-10-20
---

A clone under `/tmp` with an empty `/tmp/package.json` fails `pnpm test`: esbuild (vitest config load) and Node's ESM loader walk up to it and reject the empty JSON. An empty `/tmp/pnpm-lock.yaml` also flips `detect-test-runner`'s ancestor lockfile check from yarn to pnpm.

Fix: copy the repo outside `/tmp` and run the suite with `TMPDIR` pointing outside `/tmp` too, since the tests create their fixtures there.
