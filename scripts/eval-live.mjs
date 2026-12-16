#!/usr/bin/env node
// Tier-2 live eval recorder: runs a plugin's `claude plugin eval` suite and appends one JSONL line
// per case to docs/metrics/evals.jsonl, so pass rates build a dated history instead of a single
// progress-log line. Meant for the weekly launchd job; it never pushes.
// The job runs unattended, so every way it can fail to produce a full run raises a desktop
// notification: three weeks of timeouts, a logged-out CLI and a skipped run went unseen
// before it did. `--status` reports how old the last complete run is.
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const HISTORY_FILE = "docs/metrics/evals.jsonl";
// Pinned so runs stay comparable week to week; a model change is a deliberate edit here.
export const MODEL = "sonnet";
export const MAX_COST_USD = 3;
export const EXIT_PRECONDITION = 3;
// The job is weekly; one day of slack covers a run that started late.
export const STALE_AFTER_DAYS = 8;

const round = (n) => Math.round(n * 10000) / 10000;

export function summarize(result) {
  const plugin = result.suite.plugins[0] ?? { name: "unknown", version: "unknown" };
  const base = {
    date: result.startedAt,
    claudeVersion: result.claudeVersion,
    plugin: plugin.name,
    pluginVersion: plugin.version,
    model: result.suite.modelOverride ?? "default",
  };
  const cases = result.cases.map((c) => {
    const runs = c.arms.with ?? [];
    return {
      ...base,
      case: c.name,
      runs: runs.length,
      passed: runs.filter((r) => r.passed).length,
      passRate: c.aggregates.passRate,
      costUsd: round(runs.reduce((sum, r) => sum + (r.costUsd ?? 0) + (r.judgeCostUsd ?? 0), 0)),
      errors: runs.map((r) => r.error).filter(Boolean),
    };
  });
  const suite = {
    ...base,
    case: "*",
    casesPassed: result.aggregates.casesPassed,
    casesTotal: result.aggregates.casesTotal,
    passRate: result.aggregates.overallPassRate,
    costUsd: round(result.costUsd),
    partial: result.partial,
  };
  return [...cases, suite];
}

// A scheduled run must never commit on top of work in progress or on a feature branch.
export function checkPreconditions({ branch, porcelain }) {
  if (branch !== "main") return `on branch "${branch}", not main`;
  if (porcelain.trim() !== "") return "working tree is not clean";
  return null;
}

// What one run's records say went wrong, one line each; empty for a full green run.
export function problemsOf(records) {
  const suite = records.at(-1);
  const cases = records.slice(0, -1);
  return [
    ...(suite?.partial ? ["run was partial: some cases never ran"] : []),
    ...cases
      .filter((r) => r.errors.length > 0 || r.passRate < 1)
      .map((r) => (r.errors.length > 0 ? `${r.case}: ${r.errors[0]}` : `${r.case}: passed ${r.passed}/${r.runs}`)),
  ];
}

// A complete run is a suite line that is not partial; a run where the CLI was logged out
// records one, so it does not count either.
export function staleness(historyText, now) {
  const complete = historyText
    .split("\n")
    .filter((line) => line.trim() !== "")
    .flatMap((line) => {
      // An interrupted append leaves a torn line; the complete runs around it still count.
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    })
    .filter((r) => r.case === "*" && r.partial === false);
  const last = complete.at(-1)?.date ?? null;
  const ageDays = last === null ? null : Math.floor((now - new Date(last).getTime()) / 86_400_000);
  return { last, ageDays, isStale: ageDays === null || ageDays > STALE_AFTER_DAYS };
}

// Best-effort and macOS-only, like the launchd job it serves. The text travels as argv, so
// a case name or error message can never be read as AppleScript.
function notify(enabled, message) {
  console.error(`eval-live: ${message}`);
  if (!enabled || process.platform !== "darwin") return;
  spawnSync(
    "osascript",
    ["-e", "on run argv", "-e", "display notification (item 1 of argv) with title \"skills-monorepo evals\"", "-e", "end run", message],
    { stdio: "ignore" },
  );
}

const git = (root, args) => execFileSync("git", args, { cwd: root, encoding: "utf8" });

function main(argv) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const pluginArg = argv.indexOf("--plugin");
  const pluginName = pluginArg === -1 ? "flowstate" : argv[pluginArg + 1];
  const commit = !argv.includes("--no-commit");
  const canNotify = !argv.includes("--no-notify");
  const historyPath = join(root, HISTORY_FILE);

  if (argv.includes("--status")) {
    const { last, ageDays, isStale } = staleness(existsSync(historyPath) ? readFileSync(historyPath, "utf8") : "", Date.now());
    console.log(last === null ? "eval-live: no complete run recorded" : `eval-live: last complete run ${last.slice(0, 10)}, ${ageDays} day(s) ago${isStale ? " (stale)" : ""}`);
    process.exit(isStale ? 1 : 0);
  }

  if (commit) {
    const problem = checkPreconditions({
      branch: git(root, ["rev-parse", "--abbrev-ref", "HEAD"]).trim(),
      porcelain: git(root, ["status", "--porcelain"]),
    });
    if (problem) {
      notify(canNotify, `skipped, ${problem}`);
      process.exit(EXIT_PRECONDITION);
    }
  }

  const jsonPath = join(mkdtempSync(join(tmpdir(), "eval-live-")), "result.json");
  // --threshold 0: a failing case is a data point to record, not a crash.
  const run = spawnSync(
    "claude",
    [
      "plugin", "eval", join("plugins", pluginName),
      // Outcome cases build a fixture backlog and drive it through the plugin's CLI.
      "--scaffold",
      "--allow-tools", "Bash(node:*)",
      "--model", MODEL,
      "--ablation", "none",
      "--no-publish",
      "--trust-plugin",
      "--max-cost-usd", String(MAX_COST_USD),
      "--threshold", "0",
      "--json", jsonPath,
      // The default lands under the plugin's evals/, which flowstate's "./" skills path covers.
      "--output-dir", join(dirname(jsonPath), "report"),
    ],
    { cwd: root, stdio: "inherit" },
  );
  if (run.status !== 0 && run.status !== 2) {
    notify(canNotify, `claude plugin eval exited ${run.status}, nothing recorded`);
    process.exit(run.status ?? 1);
  }

  const records = summarize(JSON.parse(readFileSync(jsonPath, "utf8")));
  mkdirSync(dirname(historyPath), { recursive: true });
  appendFileSync(historyPath, records.map((r) => `${JSON.stringify(r)}\n`).join(""));

  const suite = records.at(-1);
  console.log(
    `eval-live: ${suite.plugin} ${suite.casesPassed}/${suite.casesTotal} cases passed, $${suite.costUsd}${suite.partial ? " (partial)" : ""}`,
  );
  if (commit) {
    git(root, ["add", HISTORY_FILE]);
    git(root, ["commit", "-m", `chore(evals): record live eval run ${suite.date.slice(0, 10)}`, "--", HISTORY_FILE]);
  }
  const problems = problemsOf(records);
  if (problems.length > 0) notify(canNotify, `${problems.length} problem(s): ${problems.slice(0, 3).join("; ")}`);
  process.exit(problems.length === 0 ? 0 : 1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
