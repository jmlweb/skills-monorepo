import { appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { today } from "./date.js";
import { canonicalBacklogPath, configDir } from "./registry.js";
export const USAGE_ENV = "FLOWSTATE_USAGE";
export function isUsageEnabled(env = process.env) {
    return env[USAGE_ENV] !== "off";
}
// Beside the registry, never in the backlog: a log line per search would dirty the
// project's working tree and conflict on every merge.
export function usagePath(env = process.env) {
    return join(configDir(env), "usage.jsonl");
}
export async function recordSurfaced(entries, via, env = process.env) {
    if (entries.length === 0 || !isUsageEnabled(env))
        return;
    const date = today();
    const lines = entries.map(({ backlog, id }) => JSON.stringify({ date, backlog: canonicalBacklogPath(backlog), id, via }));
    const file = usagePath(env);
    await mkdir(dirname(file), { recursive: true });
    await appendFile(file, `${lines.join("\n")}\n`, "utf-8");
}
function isUsageRecord(value) {
    if (typeof value !== "object" || value === null)
        return false;
    const record = value;
    return (typeof record["date"] === "string" &&
        typeof record["backlog"] === "string" &&
        typeof record["id"] === "string" &&
        (record["via"] === "search" || record["via"] === "match"));
}
// No log yet means nothing was surfaced. A line that does not parse is a torn concurrent
// append: dropping it loses one count, failing would lose the whole report.
export async function readUsage(env = process.env) {
    let content;
    try {
        content = await readFile(usagePath(env), "utf-8");
    }
    catch (error) {
        if (error.code === "ENOENT")
            return [];
        throw error;
    }
    return content
        .split("\n")
        .filter((line) => line.trim() !== "")
        .flatMap((line) => {
        try {
            const parsed = JSON.parse(line);
            return isUsageRecord(parsed) ? [parsed] : [];
        }
        catch {
            return [];
        }
    });
}
