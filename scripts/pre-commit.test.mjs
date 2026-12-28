import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const scriptsDir = fileURLToPath(new URL(".", import.meta.url));
const SRC = "plugins/demo/src/a.ts";
const DIST = "plugins/demo/dist/a.js";

let sandbox;

const git = (...args) => execFileSync("git", args, { cwd: sandbox, encoding: "utf-8" });
const write = (path, content) => writeFileSync(join(sandbox, path), content);
const runHook = () =>
  spawnSync("node", ["scripts/pre-commit.mjs"], { cwd: sandbox, encoding: "utf-8" });

beforeEach(() => {
  sandbox = mkdtempSync(join(tmpdir(), "pre-commit-"));
  for (const dir of ["scripts", "plugins/demo/src", "plugins/demo/dist"]) {
    mkdirSync(join(sandbox, dir), { recursive: true });
  }
  cpSync(join(scriptsDir, "pre-commit.mjs"), join(sandbox, "scripts/pre-commit.mjs"));
  write("package.json", JSON.stringify({ name: "root", private: true }));
  write("pnpm-workspace.yaml", 'packages:\n  - "plugins/*"\n');
  // Copying stands in for tsc: the hook only cares that build turns src/ into dist/.
  write(
    "plugins/demo/package.json",
    JSON.stringify({ name: "@test/demo", version: "1.0.0", scripts: { build: "cp src/a.ts dist/a.js" } }),
  );
  write(SRC, "one\n");
  write(DIST, "one\n");
  git("init", "-q");
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", "init");
});

afterEach(() => rmSync(sandbox, { recursive: true, force: true }));

test("rebuilds and stages dist when src is fully staged", () => {
  write(SRC, "two\n");
  git("add", SRC);
  const result = runHook();
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(git("show", `:${DIST}`), "two\n");
});

test("rejects a partially staged source and leaves the staged dist alone", () => {
  write(SRC, "two\n");
  git("add", SRC);
  appendFileSync(join(sandbox, SRC), "unstaged\n");
  const result = runHook();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /plugins\/demo\/src\/a\.ts/);
  assert.equal(git("show", `:${DIST}`), "one\n");
});

test("rejects an untracked source beside a staged one", () => {
  write(SRC, "two\n");
  git("add", SRC);
  write("plugins/demo/src/new.ts", "new\n");
  const result = runHook();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /plugins\/demo\/src\/new\.ts/);
});

test("ignores unstaged sources when no src change is staged", () => {
  write(SRC, "two\n");
  write("README.md", "docs\n");
  git("add", "README.md");
  assert.equal(runHook().status, 0);
});

test("fails when git cannot list staged files", () => {
  rmSync(join(sandbox, ".git"), { recursive: true });
  assert.notEqual(runHook().status, 0);
});
