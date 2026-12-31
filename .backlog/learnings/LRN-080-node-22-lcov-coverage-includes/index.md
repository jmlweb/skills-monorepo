---
id: LRN-080
title: Node 22 lcov coverage includes the test file itself, so coverage-subsets finds no subsets
status: active
tags: [code-hygiene, prune-tests, node-test, coverage]
task: TSK-109
created: 2026-12-31
---

`node --test --experimental-test-coverage` on Node 22.22.3 writes an `SF:` record for the
test file as well as the code under test. Node 24.24.0 leaves test files out. On Node 22 each
per-file run therefore covers lines that no other run has, and `coverage-subsets` reports zero
subsets for a node:test project even when one file is redundant.

TSK-109 fixed only the missing directory. The sandbox test accepts both behaviours. A fix would
drop the test file's own items before comparing, as `lostCoverage` in `test-verify-rewrite.ts`
already does. `--test-coverage-exclude` was not tried.
