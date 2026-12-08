---
id: RPT-046
title: test-verify-rewrite cannot read a Jest summary that lists skipped or todo tests, so every such rewrite fails
type: bug
severity: medium
status: triaged
created: 2026-12-04
triaged: 2026-12-04
task-id: TSK-101
---

## Observed

`parsePassedCount` in `plugins/code-hygiene/src/core/test-output.ts:5` reads Jest's summary with
`/Tests:\s+(?:\d+ failed, )?(\d+) passed/`. Jest prints its counts in a fixed order:
failed, skipped, todo, passed, total (`packages/jest-reporters/src/getSummary.ts` in jestjs/jest,
each part printed only when non-zero). Any `skipped` or `todo` count sits between `Tests:` (or
`failed,`) and `passed`, so the pattern stops matching and the parser returns null.

Reproduction against the committed build:

```
node -e 'import("./plugins/code-hygiene/dist/core/test-output.js").then(m=>{for (const s of ["Tests:       3 passed, 3 total","Tests:       1 skipped, 3 passed, 4 total","Tests:       1 todo, 3 passed, 4 total","Tests:       1 failed, 1 skipped, 3 passed, 5 total"]) console.log(JSON.stringify(s), "=>", m.parsePassedCount(s))})'
"Tests:       3 passed, 3 total" => 3
"Tests:       1 skipped, 3 passed, 4 total" => null
"Tests:       1 todo, 3 passed, 4 total" => null
"Tests:       1 failed, 1 skipped, 3 passed, 5 total" => null
```

## Impact

`judge` in `plugins/code-hygiene/src/commands/test-verify-rewrite.ts:145` treats a null count as
"passed count is unknown or differs between runs" and returns verdict `fail`. In a Jest project,
`/prune-tests` therefore drops every rewrite of a test file that contains a single `it.skip`,
`xit` or `it.todo`, even when the rewrite is correct. The skill says to count and hide failed
rewrites, so the user never sees why.

The only Jest case in `plugins/code-hygiene/src/core/test-output.test.ts:7` is
`2 failed, 40 passed, 42 total`, which has no skipped or todo count.

## Expected

The passed count is read from Jest summaries that also list skipped and/or todo tests, for
example `1 failed, 2 skipped, 1 todo, 3 passed, 7 total` gives 3.
