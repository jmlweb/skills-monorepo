import { appendFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { existsSync, realpathSync, statSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, parse, resolve, sep } from "node:path";
import { RegistryReadError } from "./errors.js";
import { learningsDir, SHARED_LEARNINGS_ENV } from "./paths.js";

type Env = Readonly<Record<string, string | undefined>>;

export type LearningScope = "local" | "all";

// `label` names where a learning came from: "local" for this backlog, else the project name.
export interface LearningSource {
  readonly root: string;
  readonly label: string;
}

export interface SkippedSource {
  readonly path: string;
  readonly reason: string;
}

export interface SharedBacklogs {
  readonly sources: readonly LearningSource[];
  readonly skipped: readonly SkippedSource[];
}

export function isSharedEnabled(env: Env = process.env): boolean {
  return env[SHARED_LEARNINGS_ENV] !== "off";
}

// User-level flowstate state (the registry, the usage log) lives here, outside any project.
export function configDir(env: Env = process.env): string {
  const xdgConfig = env["XDG_CONFIG_HOME"];
  const configHome =
    xdgConfig !== undefined && xdgConfig !== ""
      ? xdgConfig
      : join(env["HOME"] ?? homedir(), ".config");
  return join(configHome, "flowstate");
}

export function registryPath(env: Env = process.env): string {
  return join(configDir(env), "backlogs");
}

const TEMP_ROOTS = ["/tmp", "/private/tmp", "/var/tmp", "/private/var/tmp", "/var/folders", "/private/var/folders"];

// Sandboxes, scratch dirs and agent worktrees are gone within hours; their backlogs only
// leave dead entries behind (10 of 23 on the machine that prompted this check).
export function isEphemeralPath(path: string): boolean {
  if (path.split(sep).join("/").includes("/.claude/worktrees/")) return true;
  // TMPDIR can be pointed at a home directory or the filesystem root; a temp root that
  // wide would mark every project on the machine as temporary.
  const osTemp = canonicalBacklogPath(tmpdir());
  const isWide = osTemp === parse(osTemp).root || osTemp === canonicalBacklogPath(homedir());
  return [...TEMP_ROOTS, ...(isWide ? [] : [osTemp])].some(
    (root) => path === root || path.startsWith(`${root}${sep}`),
  );
}

// realpath folds /var and /private/var (macOS temp dirs) into one backlog identity.
export function canonicalBacklogPath(dir: string): string {
  const absolute = resolve(dir);
  return existsSync(absolute) ? realpathSync(absolute) : absolute;
}

export async function readRegistry(env: Env = process.env): Promise<string[]> {
  const file = registryPath(env);
  let content: string;
  try {
    content = await readFile(file, "utf-8");
  } catch (error) {
    // No registry yet means no backlog has registered; any other failure must surface.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw new RegistryReadError(file, error);
  }
  return content
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

export async function registerBacklog(
  dir: string,
  env: Env = process.env,
): Promise<void> {
  const entry = canonicalBacklogPath(dir);
  const file = registryPath(env);
  if (isEphemeralPath(entry) && !isIsolatedRegistry(env)) return;
  if ((await readRegistry(env)).includes(entry)) return;
  await mkdir(dirname(file), { recursive: true });
  await appendFile(file, `${entry}\n`, "utf-8");
}

// A registry that itself sits in a temp dir is an isolated run (tests, sandboxes): there
// temp backlogs are the only kind, and nothing outlives the run anyway.
function isIsolatedRegistry(env: Env): boolean {
  return isEphemeralPath(canonicalBacklogPath(registryPath(env)));
}

export interface PrunedEntry {
  readonly path: string;
  readonly reason: "missing" | "ephemeral" | "duplicate";
}

export interface RegistryPruneResult {
  readonly kept: readonly string[];
  readonly removed: readonly PrunedEntry[];
}

// Only ever run on request: reads skip a missing entry and keep it, because an unmounted
// disk looks the same as a deleted project.
export async function pruneRegistry(
  options: { readonly dryRun?: boolean } = {},
  env: Env = process.env,
): Promise<RegistryPruneResult> {
  const kept: string[] = [];
  const removed: PrunedEntry[] = [];
  const keepsEphemeral = isIsolatedRegistry(env);
  for (const path of await readRegistry(env)) {
    if (kept.includes(path)) removed.push({ path, reason: "duplicate" });
    else if (!keepsEphemeral && isEphemeralPath(path)) removed.push({ path, reason: "ephemeral" });
    else if (!existsSync(path)) removed.push({ path, reason: "missing" });
    else kept.push(path);
  }
  if (options.dryRun !== true && removed.length > 0) {
    // Through the link, so a registry kept in a dotfiles repo stays a symlink. A backlog
    // that registers between the read above and this rename is dropped; it registers
    // again on its next command.
    const file = canonicalBacklogPath(registryPath(env));
    const tmp = `${file}.${process.pid}.tmp`;
    await writeFile(tmp, kept.map((path) => `${path}\n`).join(""), "utf-8");
    await rename(tmp, file);
  }
  return { kept, removed };
}

// Entries are skipped with a reason, never pruned here: an unmounted disk keeps its entry.
export async function resolveSharedBacklogs(
  root: string,
  env: Env = process.env,
): Promise<SharedBacklogs> {
  if (!isSharedEnabled(env)) return { sources: [], skipped: [] };

  const seen = new Set<string>([canonicalBacklogPath(root)]);
  const sources: LearningSource[] = [];
  const skipped: SkippedSource[] = [];

  for (const path of await readRegistry(env)) {
    // A relative path would resolve against the caller's cwd, which is not stable.
    if (!isAbsolute(path)) {
      skipped.push({ path, reason: "relative path in registry" });
      continue;
    }

    const dir = canonicalBacklogPath(path);
    if (seen.has(dir)) continue;
    seen.add(dir);

    if (!existsSync(dir)) {
      skipped.push({ path, reason: "missing" });
      continue;
    }
    const lDir = learningsDir(dir);
    if (!existsSync(lDir) || !statSync(lDir).isDirectory()) {
      skipped.push({ path, reason: "no learnings/ dir" });
      continue;
    }

    sources.push({ root: dir, label: labelFor(dir) });
  }

  return { sources, skipped };
}

// Local first, so callers that rank with a stable sort keep local learnings ahead on ties.
export function learningSources(
  root: string,
  scope: LearningScope,
  shared: readonly LearningSource[],
): LearningSource[] {
  const local: LearningSource = { root, label: "local" };
  return scope === "local" ? [local] : [local, ...shared];
}

function labelFor(dir: string): string {
  return basename(dir) === ".backlog" ? basename(dirname(dir)) : basename(dir);
}
