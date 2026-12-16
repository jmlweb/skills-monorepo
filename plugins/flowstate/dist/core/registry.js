import { appendFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { existsSync, realpathSync, statSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, parse, resolve, sep } from "node:path";
import { RegistryReadError } from "./errors.js";
import { learningsDir, SHARED_LEARNINGS_ENV } from "./paths.js";
export function isSharedEnabled(env = process.env) {
    return env[SHARED_LEARNINGS_ENV] !== "off";
}
// User-level flowstate state (the registry, the usage log) lives here, outside any project.
export function configDir(env = process.env) {
    const xdgConfig = env["XDG_CONFIG_HOME"];
    const configHome = xdgConfig !== undefined && xdgConfig !== ""
        ? xdgConfig
        : join(env["HOME"] ?? homedir(), ".config");
    return join(configHome, "flowstate");
}
export function registryPath(env = process.env) {
    return join(configDir(env), "backlogs");
}
const TEMP_ROOTS = ["/tmp", "/private/tmp", "/var/tmp", "/private/var/tmp", "/var/folders", "/private/var/folders"];
// Sandboxes, scratch dirs and agent worktrees are gone within hours; their backlogs only
// leave dead entries behind (10 of 23 on the machine that prompted this check).
export function isEphemeralPath(path) {
    if (path.split(sep).join("/").includes("/.claude/worktrees/"))
        return true;
    // TMPDIR can be pointed at a home directory or the filesystem root; a temp root that
    // wide would mark every project on the machine as temporary.
    const osTemp = canonicalBacklogPath(tmpdir());
    const isWide = osTemp === parse(osTemp).root || osTemp === canonicalBacklogPath(homedir());
    return [...TEMP_ROOTS, ...(isWide ? [] : [osTemp])].some((root) => path === root || path.startsWith(`${root}${sep}`));
}
// realpath folds /var and /private/var (macOS temp dirs) into one backlog identity.
export function canonicalBacklogPath(dir) {
    const absolute = resolve(dir);
    return existsSync(absolute) ? realpathSync(absolute) : absolute;
}
export async function readRegistry(env = process.env) {
    const file = registryPath(env);
    let content;
    try {
        content = await readFile(file, "utf-8");
    }
    catch (error) {
        // No registry yet means no backlog has registered; any other failure must surface.
        if (error.code === "ENOENT")
            return [];
        throw new RegistryReadError(file, error);
    }
    return content
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== "");
}
export async function registerBacklog(dir, env = process.env) {
    const entry = canonicalBacklogPath(dir);
    const file = registryPath(env);
    if (isEphemeralPath(entry) && !isIsolatedRegistry(env))
        return;
    if ((await readRegistry(env)).includes(entry))
        return;
    await mkdir(dirname(file), { recursive: true });
    await appendFile(file, `${entry}\n`, "utf-8");
}
// A registry that itself sits in a temp dir is an isolated run (tests, sandboxes): there
// temp backlogs are the only kind, and nothing outlives the run anyway.
function isIsolatedRegistry(env) {
    return isEphemeralPath(canonicalBacklogPath(registryPath(env)));
}
// Only ever run on request: reads skip a missing entry and keep it, because an unmounted
// disk looks the same as a deleted project.
export async function pruneRegistry(options = {}, env = process.env) {
    const kept = [];
    const removed = [];
    const keepsEphemeral = isIsolatedRegistry(env);
    for (const path of await readRegistry(env)) {
        if (kept.includes(path))
            removed.push({ path, reason: "duplicate" });
        else if (!keepsEphemeral && isEphemeralPath(path))
            removed.push({ path, reason: "ephemeral" });
        else if (!existsSync(path))
            removed.push({ path, reason: "missing" });
        else
            kept.push(path);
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
export async function resolveSharedBacklogs(root, env = process.env) {
    if (!isSharedEnabled(env))
        return { sources: [], skipped: [] };
    const seen = new Set([canonicalBacklogPath(root)]);
    const sources = [];
    const skipped = [];
    for (const path of await readRegistry(env)) {
        // A relative path would resolve against the caller's cwd, which is not stable.
        if (!isAbsolute(path)) {
            skipped.push({ path, reason: "relative path in registry" });
            continue;
        }
        const dir = canonicalBacklogPath(path);
        if (seen.has(dir))
            continue;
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
export function learningSources(root, scope, shared) {
    const local = { root, label: "local" };
    return scope === "local" ? [local] : [local, ...shared];
}
function labelFor(dir) {
    return basename(dir) === ".backlog" ? basename(dirname(dir)) : basename(dir);
}
