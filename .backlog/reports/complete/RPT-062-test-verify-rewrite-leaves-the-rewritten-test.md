---
id: RPT-062
title: test-verify-rewrite leaves the rewritten test on disk when it is killed
type: bug
severity: medium
status: triaged
created: 2026-12-25
triaged: 2026-12-25
task-id: TSK-117
---

## Observed

`verifyRewrite` writes the rewrite over the original test (`plugins/code-hygiene/src/commands/test-verify-rewrite.ts:173`) and restores it in a `finally` block (line 211). The comment at line 162 says a crash or a timeout "can never leave the rewrite on disk". A `finally` block does not run when the process dies from SIGTERM or SIGINT, and there is no signal handler or backup file.

An outer timeout can cause this: the default limit is 10 minutes for each run (`plugins/code-hygiene/src/bin/code-hygiene.ts:28`), and one call makes up to 3 runs each for baseline, rewrite and shuffle, so a caller with a shorter command timeout kills it first.

## Reproduction

In a committed scratch repo with a passing `a.test.mjs`, and `new.txt` holding a rewrite whose first line is `// REWRITE` and whose test waits 8 seconds:

```bash
timeout 5 node <repo>/plugins/code-hygiene/dist/bin/code-hygiene.js test-verify-rewrite --cwd . --file a.test.mjs --rewritten new.txt --command '["node","--test","{file}"]' --runs 3
# exit 124
git status --porcelain
#  M a.test.mjs
head -1 a.test.mjs
# // REWRITE
```

## Expected

After SIGTERM or SIGINT the test file holds its original content. `spawnSync` blocks the event loop, so a signal handler alone would run only after the current child ends; the fix has to account for that.
