import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { appendFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { readUsage, recordSurfaced, usagePath } from "./usage.js";
import { canonicalBacklogPath } from "./registry.js";
import { learningCreate } from "../commands/learning-create.js";
import { learningUsage } from "../commands/learning-usage.js";
import { setup } from "../commands/setup.js";

let tmp: string;
let env: Record<string, string>;

beforeEach(async () => {
  tmp = await mkdtemp(join(tmpdir(), "flowstate-usage-"));
  env = { XDG_CONFIG_HOME: join(tmp, "config") };
});

afterEach(async () => {
  await rm(tmp, { recursive: true, force: true });
});

describe("recordSurfaced / readUsage", () => {
  it("appends one JSON line per learning beside the registry", async () => {
    await recordSurfaced(
      [
        { backlog: tmp, id: "LRN-001" },
        { backlog: tmp, id: "LRN-002" },
      ],
      "search",
      env,
    );
    await recordSurfaced([{ backlog: tmp, id: "LRN-001" }], "match", env);

    expect(usagePath(env)).toBe(join(tmp, "config", "flowstate", "usage.jsonl"));
    const lines = (await readFile(usagePath(env), "utf-8")).trim().split("\n");
    expect(lines).toHaveLength(3);
    expect(JSON.parse(lines[2]!)).toMatchObject({
      backlog: canonicalBacklogPath(tmp),
      id: "LRN-001",
      via: "match",
    });
  });

  it("writes nothing for an empty result or when FLOWSTATE_USAGE=off", async () => {
    await recordSurfaced([], "search", env);
    await recordSurfaced([{ backlog: tmp, id: "LRN-001" }], "search", {
      ...env,
      FLOWSTATE_USAGE: "off",
    });
    expect(await readUsage(env)).toEqual([]);
  });

  it("skips a torn line and keeps the records around it", async () => {
    await recordSurfaced([{ backlog: tmp, id: "LRN-001" }], "search", env);
    await appendFile(usagePath(env), '{"date":"2026-12-16","backl\n');
    await recordSurfaced([{ backlog: tmp, id: "LRN-002" }], "match", env);
    expect((await readUsage(env)).map((record) => record.id)).toEqual(["LRN-001", "LRN-002"]);
  });
});

describe("learningUsage", () => {
  it("lists every active learning, never-surfaced first, counting only this backlog", async () => {
    const root = join(tmp, "project", ".backlog");
    await setup(root, "Test");
    await learningCreate(root, { title: "Turbo exec format error", tags: [], body: "x" });
    await learningCreate(root, { title: "Worktree guard rejects git", tags: [], body: "x" });
    await recordSurfaced([{ backlog: root, id: "LRN-002" }], "search", env);
    await recordSurfaced([{ backlog: root, id: "LRN-002" }], "match", env);
    await recordSurfaced([{ backlog: join(tmp, "other"), id: "LRN-001" }], "search", env);

    const usage = await learningUsage(root, await readUsage(env));
    expect(usage.map(({ id, surfaced, matched }) => ({ id, surfaced, matched }))).toEqual([
      { id: "LRN-001", surfaced: 0, matched: 0 },
      { id: "LRN-002", surfaced: 2, matched: 1 },
    ]);
    expect(usage[0]?.lastSurfaced).toBe("never");
    expect(usage[1]?.lastSurfaced).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
