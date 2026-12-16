---
id: RPT-055
title: prune-tests coverage step crashes for node:test projects because the coverage directory is never created
type: bug
severity: medium
status: triaged
created: 2026-12-16
triaged: 2026-12-16
task-id: TSK-109
---

## Location

- `plugins/code-hygiene/src/commands/detect-test-runner.ts:113-116`: the node:test
  `coverageCommand` is `node --test --experimental-test-coverage --test-reporter=lcov
  --test-reporter-destination={dir}/lcov.info {file}`.
- `plugins/code-hygiene/skills/prune-tests/SKILL.md:56` (step 4): `{dir}` is replaced by
  `<scratch>/cov/<n>`, where only `<scratch>` is created (`mktemp -d`). Nothing creates
  `cov/<n>`.

## Problem

Vitest (`--coverage.reportsDirectory`) and Jest (`--coverageDirectory`) create their
output directory. Node's `--test-reporter-destination` opens the file with a plain write
stream and does not create parent directories, so every per-file coverage run in step 4
fails with `ENOENT` and exit 7 on a node:test project. `coverage-subsets` then has no
coverage files to read, and the documented coverage-subset analysis never runs for one of
the three supported runners.

`test-verify-rewrite` is not affected: it fills `{dir}` with a `mkdtempSync` directory
(`plugins/code-hygiene/src/commands/test-verify-rewrite.ts:76`).

## Reproduction

```bash
cd "$(mktemp -d)"
printf 'import test from "node:test";\ntest("a",()=>{});\n' > a.test.mjs
node --test --experimental-test-coverage --test-reporter=lcov \
  --test-reporter-destination=cov/1/lcov.info a.test.mjs; echo "exit $?"
```

Observed (Node v25.8.0):

```
Error: ENOENT: no such file or directory, open 'cov/1/lcov.info'
exit 7
```

## Suggested fix

Have step 4 of the skill create `<scratch>/cov/<n>` before running `coverageCommand`
(and say so in its completion criterion), or make the node:test `coverageCommand`
independent of a pre-existing directory. Cover it in `scripts/sandbox-prune-tests.mjs`
with a node:test fixture if the sandbox only exercises vitest today.
