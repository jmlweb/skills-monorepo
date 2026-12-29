import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { HISTORY_FILE, checkPreconditions, checkPushable, parseOptions, problemsOf, pushHistory, staleness, summarize, warningsOf } from "./eval-live.mjs";

const run = (passed, costUsd, error = null) => ({ score: passed ? 1 : 0, passed, turns: 2, costUsd, judgeCostUsd: 0, error });

const result = {
  schemaVersion: 1,
  claudeVersion: "2.1.304",
  startedAt: "2026-10-20T00:46:19.526Z",
  costUsd: 0.12345,
  partial: false,
  suite: { modelOverride: "sonnet", plugins: [{ name: "flowstate", version: "2.18.2", path: "/x" }] },
  cases: [
    { name: "add-task-fires", arms: { with: [run(true, 0.03), run(true, 0.03)] }, aggregates: { score: 1, passRate: 1 } },
    { name: "idea-fires", arms: { with: [run(true, 0.03), run(false, 0.03345, "max_turns")] }, aggregates: { score: 0.5, passRate: 0.5 } },
  ],
  aggregates: { casesTotal: 2, casesPassed: 1, overallScore: 0.75, overallPassRate: 0.5 },
};

test("summarize emits one record per case plus a suite record", () => {
  const records = summarize(result);
  assert.equal(records.length, 3);
  assert.deepEqual(records.map((r) => r.case), ["add-task-fires", "idea-fires", "*"]);
  for (const r of records) {
    assert.equal(r.plugin, "flowstate");
    assert.equal(r.pluginVersion, "2.18.2");
    assert.equal(r.model, "sonnet");
    assert.equal(r.date, "2026-10-20T00:46:19.526Z");
  }
});

test("case records count passed runs and keep run errors", () => {
  const [, idea] = summarize(result);
  assert.equal(idea.runs, 2);
  assert.equal(idea.passed, 1);
  assert.equal(idea.passRate, 0.5);
  assert.equal(idea.costUsd, 0.0635);
  assert.deepEqual(idea.errors, ["max_turns"]);
});

test("suite record carries totals and the partial flag", () => {
  const suite = summarize({ ...result, partial: true }).at(-1);
  assert.equal(suite.casesPassed, 1);
  assert.equal(suite.casesTotal, 2);
  assert.equal(suite.passRate, 0.5);
  assert.equal(suite.costUsd, 0.1235);
  assert.equal(suite.partial, true);
});

test("checkPreconditions allows only a clean main", () => {
  assert.equal(checkPreconditions({ branch: "main", porcelain: "" }), null);
  assert.match(checkPreconditions({ branch: "feat/x", porcelain: "" }), /not main/);
  assert.match(checkPreconditions({ branch: "main", porcelain: " M README.md\n" }), /not clean/);
});

test("problemsOf is empty for a full green run and names each failing case otherwise", () => {
  const green = summarize({ ...result, cases: [result.cases[0]] });
  assert.deepEqual(problemsOf(green), []);
  assert.deepEqual(problemsOf(summarize({ ...result, partial: true })), [
    "run was partial: some cases never ran",
    "idea-fires: max_turns",
  ]);
  const flaky = { name: "overview-fires", arms: { with: [run(true, 0.03), run(false, 0.03)] }, aggregates: { score: 0.5, passRate: 0.5 } };
  assert.deepEqual(problemsOf(summarize({ ...result, cases: [flaky] })), ["overview-fires: passed 1/2"]);
});

test("staleness counts from the last complete run and ignores partial ones", () => {
  const line = (date, partial) => JSON.stringify({ date, case: "*", partial });
  const history = [line("2026-11-23T08:10:21.757Z", false), JSON.stringify({ date: "2026-11-30T08:05:40.084Z", case: "idea-fires" }), line("2026-12-07T08:25:03.598Z", true)].join("\n");
  assert.deepEqual(staleness(history, Date.parse("2026-11-30T09:00:00Z")), { last: "2026-11-23T08:10:21.757Z", ageDays: 7, isStale: false });
  assert.equal(staleness(history, Date.parse("2026-12-16T09:00:00Z")).isStale, true);
  assert.deepEqual(staleness("", Date.parse("2026-12-16T09:00:00Z")), { last: null, ageDays: null, isStale: true });
});

test("a passed case that only hit a limit is a warning, any other error stays a problem", () => {
  const withErrors = (...runs) =>
    summarize({ ...result, cases: [{ name: "add-task-fires", arms: { with: runs }, aggregates: { passRate: runs.filter((r) => r.passed).length / runs.length } }] });
  const slow = withErrors(run(true, 0.03, "timed out after 120s"), run(true, 0.03));
  assert.deepEqual(problemsOf(slow), []);
  assert.deepEqual(warningsOf(slow), ["add-task-fires: passed, but 1/2 runs hit a limit: timed out after 120s"]);
  const wordy = withErrors(run(true, 0.03, "exit 1: Reached maximum number of turns (4) · stderr: noise"));
  assert.deepEqual(problemsOf(wordy), []);
  assert.deepEqual(warningsOf(wordy), ["add-task-fires: passed, but 1/1 runs hit a limit: exit 1: Reached maximum number of turns (4)"]);

  const failed = withErrors(run(false, 0.03, "timed out after 120s"), run(true, 0.03));
  assert.deepEqual(problemsOf(failed), ["add-task-fires: timed out after 120s"]);
  assert.deepEqual(warningsOf(failed), []);

  const crashed = withErrors(run(true, 0.03, "exit 1: boom"), run(true, 0.03));
  assert.deepEqual(problemsOf(crashed), ["add-task-fires: exit 1: boom"]);
});

test("parseOptions reads known options and rejects anything else", () => {
  assert.equal(parseOptions([]).plugin, "flowstate");
  assert.equal(parseOptions(["--plugin", "dev-workflow"]).plugin, "dev-workflow");
  assert.equal(parseOptions(["--help"]).help, true);
  assert.equal(parseOptions(["--push"]).push, true);
  assert.throws(() => parseOptions(["--hlep"]));
  assert.throws(() => parseOptions(["flowstate"]));
  assert.throws(() => parseOptions(["--push", "--no-commit"]), /needs a commit/);
});

// A bare remote with two clones: the job's own, and someone else's that moves main.
function makeClones(attributes) {
  const dir = mkdtempSync(join(tmpdir(), "eval-live-test-"));
  const git = (cwd, ...args) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const [remote, job, other] = ["remote.git", "job", "other"].map((name) => join(dir, name));
  const commitTo = (clone, file, text) => {
    mkdirSync(dirname(join(clone, file)), { recursive: true });
    appendFileSync(join(clone, file), text);
    git(clone, "add", ".");
    git(clone, "commit", "-m", `change ${file}`);
  };
  git(dir, "init", "--bare", "-b", "main", remote);
  git(dir, "clone", remote, other);
  git(other, "checkout", "-B", "main");
  writeFileSync(join(other, ".gitattributes"), attributes);
  commitTo(other, HISTORY_FILE, "first\n");
  git(other, "push", "origin", "HEAD:main");
  git(dir, "clone", remote, job);
  for (const clone of [job, other]) {
    git(clone, "config", "user.name", "t");
    git(clone, "config", "user.email", "t@example.com");
  }
  return { git, job, other, commitTo };
}
const repoAttributes = readFileSync(new URL("../.gitattributes", import.meta.url), "utf8");

test("pushHistory keeps both sides when main gained history during the run", () => {
  const { git, job, other, commitTo } = makeClones(repoAttributes);
  commitTo(job, HISTORY_FILE, "job\n");
  commitTo(other, HISTORY_FILE, "other\n");
  git(other, "push", "origin", "HEAD:main");
  assert.equal(pushHistory(job), true);
  assert.deepEqual(git(job, "show", `origin/main:${HISTORY_FILE}`).trim().split("\n").sort(), ["first", "job", "other"]);
});

test("pushHistory leaves no half-done rebase behind when it fails", () => {
  const { git, job, other, commitTo } = makeClones("");
  commitTo(job, HISTORY_FILE, "job\n");
  commitTo(other, HISTORY_FILE, "other\n");
  git(other, "push", "origin", "HEAD:main");
  assert.equal(pushHistory(job), false);
  assert.equal(git(job, "rev-parse", "--abbrev-ref", "HEAD").trim(), "main");
  assert.equal(git(job, "status", "--porcelain"), "");
});

test("checkPushable allows unpushed history but no other commit, and refuses a stale clone", () => {
  const { git, job, other, commitTo } = makeClones(repoAttributes);
  assert.equal(checkPushable(job), null);
  commitTo(job, HISTORY_FILE, "job\n");
  assert.equal(checkPushable(job), null);
  commitTo(job, "package.json", "{}");
  assert.match(checkPushable(job), /package\.json/);
  commitTo(other, "README.md", "hi");
  git(other, "push", "origin", "HEAD:main");
  assert.match(checkPushable(job), /up to date/);
});
