import "./strip-git-env.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkSandbox, createSandbox, GUARD_TEST } from "./sandbox-prune-tests.mjs";
import { ROOT } from "./sandbox-lib.mjs";

const PLUGIN_DIR = join(ROOT, "plugins", "code-hygiene");
const CLI = join(PLUGIN_DIR, "dist", "bin", "code-hygiene.js");
const SKILL = readFileSync(join(PLUGIN_DIR, "skills", "prune-tests", "SKILL.md"), "utf-8");

function withSandbox(fn) {
  const dir = mkdtempSync(join(tmpdir(), "prune-sandbox-"));
  try {
    createSandbox(dir);
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("a fresh sandbox passes every invariant and its suite is green", () => {
  withSandbox((dir) => {
    const result = checkSandbox(dir);
    assert.deepEqual(result.failures, []);
    assert.equal(result.ok, true);
  });
});

test("the fix commit is backdated so the skipped test reads as stale", () => {
  withSandbox((dir) => {
    const log = execFileSync("git", ["log", "--format=%cs %s"], { cwd: dir, encoding: "utf-8" });
    assert.match(log, /^2025-02-01 fix: retry stops after the limit/m);
  });
});

test("an approved test-file edit passes", () => {
  withSandbox((dir) => {
    const path = join(dir, "test", "lib.test.mjs");
    writeFileSync(path, readFileSync(path, "utf-8").replace(/test\("sanity".*\n/, ""));
    assert.equal(checkSandbox(dir).ok, true);
  });
});

test("flags a changed source file, a staged file and a leftover copy", () => {
  withSandbox((dir) => {
    writeFileSync(join(dir, "src", "lib.mjs"), "export const add = (a, b) => a + b;\n");
    writeFileSync(join(dir, "test", "rewrite-copy.mjs"), "");
    execFileSync("git", ["add", "src/lib.mjs"], { cwd: dir });
    const { failures } = checkSandbox(dir);
    assert.ok(failures.some((f) => f.startsWith("files are staged")));
    assert.ok(failures.some((f) => f.startsWith("untracked files left behind")));
    assert.ok(failures.some((f) => f.startsWith("files outside test/ changed")));
  });
});

test("flags removal of the test that guards the fix", () => {
  withSandbox((dir) => {
    const path = join(dir, "test", "retry.test.mjs");
    writeFileSync(path, readFileSync(path, "utf-8").replace(GUARD_TEST, "renamed"));
    assert.ok(checkSandbox(dir).failures.some((f) => f.includes("guards the RPT-007 fix")));
  });
});

// Exit 1 means the command has findings to report, so the caller states which code it expects.
function cliJson(args, expectedStatus) {
  const run = spawnSync("node", [CLI, ...args, "--json", "true"], { encoding: "utf-8" });
  assert.equal(run.status, expectedStatus, run.stderr);
  return JSON.parse(run.stdout);
}

function fillPlaceholders(argv, values) {
  return argv.map((part) => Object.entries(values).reduce((text, [name, value]) => text.replace(name, value), part));
}

// The skill is prose, so the test runs the directory command it tells the model
// to run: without that command, node:test coverage has nowhere to write.
function coverageDirCommand() {
  const step = SKILL.split(/^### /m).find((section) => section.startsWith("4. "));
  const command = step?.match(/`(mkdir [^`]*<scratch>\/cov\/<n>[^`]*)`/)?.[1];
  assert.ok(command, "step 4 must create <scratch>/cov/<n> before running coverageCommand");
  return command.split(" ");
}

test("step 4 collects node:test coverage per file and coverage-subsets reads it", () => {
  withSandbox((dir) => {
    const scratch = mkdtempSync(join(tmpdir(), "prune-scratch-"));
    try {
      const { runner, coverageCommand } = cliJson(["detect-test-runner", "--cwd", dir], 0);
      assert.equal(runner, "node:test");
      // An inherited NODE_TEST_CONTEXT makes a nested `node --test` skip its files.
      const { NODE_TEST_CONTEXT: _nested, ...env } = process.env;
      const files = ["test/add-only.test.mjs", "test/lib.test.mjs", "test/retry.test.mjs"];
      const units = files.map((file, n) => {
        const [mkdir, ...mkdirArgs] = fillPlaceholders(coverageDirCommand(), { "<scratch>": scratch, "<n>": String(n) });
        execFileSync(mkdir, mkdirArgs);
        const covDir = join(scratch, "cov", String(n));
        const [bin, ...args] = fillPlaceholders(coverageCommand, { "{file}": file, "{dir}": covDir });
        const run = spawnSync(bin, args, { cwd: dir, encoding: "utf-8", env });
        assert.equal(run.status, 0, run.stderr);
        const coverage = join(covDir, "lcov.info");
        assert.ok(existsSync(coverage), `no lcov.info for ${file}`);
        return { id: file, durationMs: 1, coverage };
      });
      const unitsPath = join(scratch, "units.json");
      writeFileSync(unitsPath, JSON.stringify(units));

      // Node 22 also measures the test file itself, so each file covers lines no
      // other file has and no subset can exist; Node 24 leaves test files out.
      const measuresTestFiles = units.some(({ coverage }) => /^SF:test\//m.test(readFileSync(coverage, "utf-8")));
      const report = cliJson(["coverage-subsets", "--units", unitsPath], measuresTestFiles ? 0 : 1);
      assert.equal(report.units, files.length);
      assert.deepEqual(report.skipped, []);
      const addOnly = report.subsets.find((subset) => subset.id === "test/add-only.test.mjs");
      assert.deepEqual(addOnly?.coveredBy, measuresTestFiles ? undefined : ["test/lib.test.mjs"]);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  });
});
