#!/usr/bin/env node
// Runs before every git commit.
// For each plugin with staged src/ changes, rebuilds dist/ and re-stages it.
// When a skill or its routing cases are staged, runs the routing eval so a new skill
// without cases fails here instead of in CI.

import { execFileSync, execSync } from "node:child_process";
import { readdirSync, existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const pluginsDir = join(root, "plugins");

// A git failure must throw: an empty list would skip every check and let the commit through.
// -z keeps paths unquoted and leaves the leading space of a status code intact.
function gitRecords(...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf-8" }).split("\0").filter(Boolean);
}

// --no-renames lists both sides of a move, so moving a file out of src/ still triggers a build.
const getStagedFiles = () =>
  gitRecords("diff", "--cached", "--name-only", "--no-renames", "-z");

// The build reads the working tree, not the index. Anything unstaged or untracked in src/
// would be compiled into the committed dist/ without its source.
function getUnstagedSources(pluginDir) {
  const src = `plugins/${pluginDir}/src`;
  return [
    ...gitRecords("diff", "--name-only", "-z", "--", src),
    ...gitRecords("ls-files", "--others", "--exclude-standard", "-z", "--", src),
  ];
}

function buildPlugin(packageName) {
  execSync(`pnpm --filter "${packageName}" run build`, {
    cwd: root,
    stdio: "inherit",
  });
}

function stagePluginDist(pluginDir) {
  execFileSync("git", ["add", `plugins/${pluginDir}/dist`], {
    cwd: root,
    stdio: "inherit",
  });
}

const staged = getStagedFiles();

const touchesRouting = staged.some((f) =>
  /^plugins\/[^/]+\/(skills\/[^/]+\/SKILL\.md|evals\/routing\.json)$/.test(f),
);

if (touchesRouting) {
  console.log("[pre-commit] Running routing eval.");
  try {
    execSync("node scripts/routing-eval.mjs", { cwd: root, stdio: "inherit" });
  } catch {
    process.exit(1);
  }
}

const pluginsToBuild = readdirSync(pluginsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .filter((d) => staged.some((f) => f.startsWith(`plugins/${d.name}/src/`)))
  .map((d) => {
    const pkgPath = join(pluginsDir, d.name, "package.json");
    if (!existsSync(pkgPath)) return null;
    const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
    return { dir: d.name, name: pkg.name };
  })
  .filter(Boolean);

if (pluginsToBuild.length === 0) {
  process.exit(0);
}

// `git commit <path>` commits from a temporary index. dist/ staged there never reaches the
// real index, which keeps the old build and would revert dist/ in the next commit.
if (basename(process.env.GIT_INDEX_FILE ?? "").startsWith("next-index-")) {
  console.error("[pre-commit] ERROR: plugin sources cannot be committed with `git commit <path>`.");
  console.error("Stage them with git add, then run git commit without paths.");
  process.exit(1);
}

const unstagedSources = pluginsToBuild.flatMap((p) => getUnstagedSources(p.dir));
if (unstagedSources.length > 0) {
  console.error("[pre-commit] ERROR: dist/ is built from the working tree, and these sources are not fully staged:");
  for (const file of unstagedSources) console.error(`  ${file}`);
  console.error("Stage them, or stash them with: git stash push --keep-index --include-untracked");
  console.error("(git stash pop can conflict if a file has both staged and unstaged edits.)");
  process.exit(1);
}

console.log(
  `[pre-commit] Building: ${pluginsToBuild.map((p) => p.dir).join(", ")}`
);

for (const plugin of pluginsToBuild) {
  buildPlugin(plugin.name);
  stagePluginDist(plugin.dir);
}

console.log("[pre-commit] dist/ rebuilt and staged.");
