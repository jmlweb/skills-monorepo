#!/usr/bin/env node
// Tier-2 live eval recorder: runs a plugin's `claude plugin eval` suite and appends one JSONL line
// per case to docs/metrics/evals.jsonl, so pass rates build a dated history instead of a single
// progress-log line. Meant for the weekly launchd job, which runs it with --push from its own clone, so
// work in progress in the everyday checkout cannot block it. Without --push it never pushes.
// The job runs unattended, so every way it can fail to produce a full run raises a desktop
// notification: three weeks of timeouts, a logged-out CLI and a skipped run went unseen
// before it did. `--status` reports how old the last complete run is.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

export const HISTORY_FILE = "docs/metrics/evals.jsonl";
// Pinned so runs stay comparable week to week; a model change is a deliberate edit here.
export const MODEL = "sonnet";
export const MAX_COST_USD = 3;
// Every failure this script has already alerted on. The launchd job raises its own alert for
// any other non-zero code, which covers a script too broken to start.
export const EXIT_ALERTED = 3;
// The job is weekly; one day of slack covers a run that started late.
export const STALE_AFTER_DAYS = 8;

const HELP = `Usage: node scripts/eval-live.mjs [options]

Runs a paid live eval suite and records it in ${HISTORY_FILE}.

  --plugin <name>  plugin to evaluate (default: flowstate)
  --no-commit      record without committing; skips the clean-main check
  --push           push the recorded commit to origin/main (for the job's own clone)
  --no-notify      no desktop notification or alert
  --status         print the age of the last complete run and exit
  --help           print this help and exit`;

// Strict on purpose: an ignored typo here starts a run that costs money.
export function parseOptions(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      plugin: { type: "string", default: "flowstate" },
      "no-commit": { type: "boolean", default: false },
      push: { type: "boolean", default: false },
      "no-notify": { type: "boolean", default: false },
      status: { type: "boolean", default: false },
      help: { type: "boolean", default: false },
    },
  });
  if (values.push && values["no-commit"]) throw new Error("--push needs a commit; drop --no-commit");
  return values;
}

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

// A stalled connection must end in an alert, not in a job that never finishes.
const GIT_TIMEOUT_MS = 120_000;

const isLimit = (error) => /^(timed out|exit \d+: Reached maximum number of turns)/.test(error);
// The CLI appends its stderr, which buries the reason in an alert.
const reason = (r) => r.errors[0].split(" · stderr:")[0];
// A routing case can pass its check and then run on until a time or turn limit stops it.
const onlySlow = (r) => r.passRate === 1 && r.errors.length > 0 && r.errors.every(isLimit);

// What one run's records say went wrong, one line each; empty when every case passed.
export function problemsOf(records) {
  const suite = records.at(-1);
  const cases = records.slice(0, -1);
  return [
    ...(suite?.partial ? ["run was partial: some cases never ran"] : []),
    ...cases
      .filter((r) => (r.errors.length > 0 || r.passRate < 1) && !onlySlow(r))
      .map((r) => (r.errors.length > 0 ? `${r.case}: ${reason(r)}` : `${r.case}: passed ${r.passed}/${r.runs}`)),
  ];
}

// Cases that passed but hit a limit: worth a log line, not an alert.
export function warningsOf(records) {
  return records
    .slice(0, -1)
    .filter(onlySlow)
    .map((r) => `${r.case}: passed, but ${r.errors.length}/${r.runs} runs hit a limit: ${reason(r)}`);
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
// a case name or error message can never be read as AppleScript. A notification disappears
// on its own and was missed more than once, so an alert that waits for a click goes with it;
// it is detached so the job can end while the alert is still open.
function notify(enabled, message) {
  console.error(`eval-live: ${message}`);
  if (!enabled || process.platform !== "darwin") return;
  const title = "skills-monorepo evals";
  const script = (line) => ["-e", "on run argv", "-e", line, "-e", "end run", message, title];
  spawnSync("osascript", script("display notification (item 1 of argv) with title (item 2 of argv)"), { stdio: "ignore" });
  const alert = spawn("osascript", script("display alert (item 2 of argv) message (item 1 of argv) as warning"), {
    detached: true,
    stdio: "ignore",
  });
  alert.on("error", () => {});
  alert.unref();
}

const git = (root, args) => execFileSync("git", args, { cwd: root, encoding: "utf8", timeout: GIT_TIMEOUT_MS });

// Checked before paying for a run. Returns why a push must not happen, or null.
export function checkPushable(root) {
  try {
    git(root, ["fetch", "--quiet", "origin", "main"]);
    git(root, ["merge-base", "--is-ancestor", "origin/main", "HEAD"]);
  } catch {
    return "the clone could not be brought up to date with origin/main";
  }
  // Pushing a version bump to main ships a plugin, so nothing but history may go along.
  const extra = git(root, ["log", "--format=", "--name-only", "origin/main..HEAD"])
    .split("\n")
    .filter((file) => file !== "" && file !== HISTORY_FILE);
  return extra.length > 0 ? `unpushed commits touch ${extra[0]}` : null;
}

// Returns whether the recorded commit reached origin/main, which may have moved during the run.
export function pushHistory(root) {
  try {
    git(root, ["pull", "--quiet", "--rebase", "origin", "main"]);
    git(root, ["push", "--quiet", "origin", "HEAD:main"]);
    return true;
  } catch {
    // A rebase left half done would block every later week.
    try {
      git(root, ["rebase", "--abort"]);
    } catch {
      // No rebase was in progress.
    }
    return false;
  }
}

function main(argv) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  let options;
  try {
    options = parseOptions(argv);
  } catch (error) {
    console.error(`eval-live: ${error.message}\n\n${HELP}`);
    process.exit(2);
  }
  if (options.help) {
    console.log(HELP);
    process.exit(0);
  }
  const pluginName = options.plugin;
  const commit = !options["no-commit"];
  const canNotify = !options["no-notify"];
  const historyPath = join(root, HISTORY_FILE);

  if (options.status) {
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
      process.exit(EXIT_ALERTED);
    }
  }

  if (options.push) {
    const problem = checkPushable(root);
    if (problem) {
      notify(canNotify, `skipped, ${problem}`);
      process.exit(EXIT_ALERTED);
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
    process.exit(EXIT_ALERTED);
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
  if (options.push && !pushHistory(root)) problems.push("run recorded, but not pushed to origin/main");
  for (const warning of warningsOf(records)) console.log(`eval-live: warning, ${warning}`);
  if (problems.length > 0) notify(canNotify, `${problems.length} problem(s): ${problems.slice(0, 3).join("; ")}`);
  process.exit(problems.length === 0 ? 0 : EXIT_ALERTED);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  try {
    main(argv);
  } catch (error) {
    console.error(error);
    notify(!argv.includes("--no-notify"), `crashed, ${error.message.split("\n")[0]}`);
    process.exit(EXIT_ALERTED);
  }
}
