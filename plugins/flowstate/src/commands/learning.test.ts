import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { learningCreate } from "./learning-create.js";
import { learningMove } from "./learning-move.js";
import { DuplicateLearningError } from "../core/errors.js";
import { taskCreate } from "./task-create.js";
import { setup } from "./setup.js";
import { readEntity } from "../core/fs.js";
import { FileStore } from "../core/file-store.js";

let tmp: string;

beforeEach(async () => {
  tmp = await mkdtemp(join(tmpdir(), "flowstate-test-"));
  await setup(tmp, "Test");
});

afterEach(async () => {
  await rm(tmp, { recursive: true, force: true });
});

describe("learningCreate", () => {
  it("creates a learning directory with index.md", async () => {
    const result = await learningCreate(tmp, {
      title: "Mocking considered harmful",
      tags: ["testing", "mocking"],
      body: "# Mocking considered harmful\n\n## Context\n\nWe mocked too much.",
    });

    expect(result.id).toBe("LRN-001");
    expect(result.path).toContain("LRN-001-mocking-considered-harmful/index.md");

    const doc = await readEntity(result.path);
    const fm = doc.frontmatter as Record<string, unknown>;
    expect(fm["tags"]).toEqual(["testing", "mocking"]);
  });

  it("updates learnings index", async () => {
    await learningCreate(tmp, {
      title: "Always test edge cases",
      tags: ["testing"],
      body: "Content",
    });

    const index = await readFile(
      join(tmp, "learnings", "index.md"),
      "utf-8",
    );
    expect(index).toContain("| LRN-001 | Always test edge cases |");
  });

  it("escapes a pipe in the title in the learnings index row", async () => {
    await learningCreate(tmp, {
      title: "zsh: $F | head aborts",
      tags: ["shell"],
      body: "Content",
    });

    const index = await readFile(join(tmp, "learnings", "index.md"), "utf-8");
    expect(index).toContain("| LRN-001 | zsh: $F \\| head aborts | shell | active |");
  });

  it("does not fail when the target task has no Learnings section", async () => {
    await taskCreate(new FileStore(tmp), {
      title: "Legacy task",
      priority: "P2",
      tags: [],
      description: "Desc",
      criteria: [],
      source: "manual",
      dependsOn: [],
    });

    // Strip the Learnings section to simulate a legacy/manual task
    const { writeFile } = await import("node:fs/promises");
    const taskFile = join(
      tmp,
      "tasks",
      "pending",
      "TSK-001-legacy-task.md",
    );
    const original = await readFile(taskFile, "utf-8");
    const stripped = original.replace(/\n## Learnings\n/, "\n");
    await writeFile(taskFile, stripped, "utf-8");

    await expect(
      learningCreate(tmp, {
        title: "Still works",
        tags: [],
        body: "Content",
        task: "TSK-001",
      }),
    ).resolves.toMatchObject({ id: "LRN-001" });

    const after = await readFile(taskFile, "utf-8");
    expect(after).toBe(stripped);
  });

  it("refuses a near-identical title, names the duplicate, and writes nothing", async () => {
    await learningCreate(tmp, {
      title: "pnpm build via turbo can fail with Exec format error; run per-package scripts with pnpm -r",
      tags: ["tooling"],
      body: "First",
    });

    const attempt = learningCreate(tmp, {
      title: "pnpm build via turbo can fail locally with Exec format error; build per plugin with tsc",
      tags: ["tooling"],
      body: "Second",
    });
    await expect(attempt).rejects.toBeInstanceOf(DuplicateLearningError);
    await expect(attempt).rejects.toThrow(/Duplicate of LRN-001 .*--force true/);

    const entries = await readdir(join(tmp, "learnings"));
    expect(entries.filter((name) => name.startsWith("LRN-"))).toHaveLength(1);
  });

  it("creates the duplicate when forced", async () => {
    const input = { title: "Turbo exec format error on build", tags: [], body: "Content" };
    await learningCreate(tmp, input);
    const result = await learningCreate(tmp, { ...input, force: true });
    expect(result.id).toBe("LRN-002");
    expect(result.similar?.[0]).toEqual({ id: "LRN-001", title: input.title, similarity: 1 });
  });

  it("creates a long unrelated title: similarity does not grow with length", async () => {
    await learningCreate(tmp, {
      title: "Wait for CI on main before pushing a release tag; CLI-spawning suites need an explicit vitest timeout",
      tags: ["release", "vitest"],
      body: "Content mentioning timers, code, test and promise.",
    });
    const result = await learningCreate(tmp, {
      title: "Vitest fake timers need advanceTimersByTimeAsync when the code under test awaits a promise",
      tags: ["testing", "vitest"],
      body: "Content",
    });
    expect(result.id).toBe("LRN-002");
    expect(result.similar).toBeUndefined();
  });

  it("reports a related learning below the duplicate threshold without refusing", async () => {
    await learningCreate(tmp, {
      title: "Worktree agents must call /usr/bin/git; RTK rewrite trips the isolation guard",
      tags: [],
      body: "Content",
    });
    const result = await learningCreate(tmp, {
      title: "Worktree guard rejects rtk-rewritten git; use /usr/bin/git",
      tags: [],
      body: "Content",
    });
    expect(result.id).toBe("LRN-002");
    expect(result.similar).toEqual([
      expect.objectContaining({ id: "LRN-001", similarity: 0.43 }),
    ]);
  });

  it("treats short titles as duplicates only when they are the same title", async () => {
    await learningCreate(tmp, { title: "Redis timeouts", tags: [], body: "Content" });
    await expect(
      learningCreate(tmp, { title: "Redis eviction", tags: [], body: "Content" }),
    ).resolves.toMatchObject({ id: "LRN-002" });
    await expect(
      learningCreate(tmp, { title: " redis Timeouts ", tags: [], body: "Content" }),
    ).rejects.toBeInstanceOf(DuplicateLearningError);
  });

  it("does not round a title just under the threshold up into a duplicate", async () => {
    // 100 shared terms of 201 distinct ones: 0.4975, which displays as 0.5.
    const words = (prefix: string, count: number) =>
      Array.from({ length: count }, (_, i) => `${prefix}${i}zz`).join(" ");
    await learningCreate(tmp, { title: `${words("shared", 100)} ${words("left", 50)}`, tags: [], body: "x" });
    const result = await learningCreate(tmp, {
      title: `${words("shared", 100)} ${words("right", 51)}`,
      tags: [],
      body: "x",
    });
    expect(result.id).toBe("LRN-002");
    expect(result.similar?.[0]?.similarity).toBe(0.5);
  });

  it("ignores archived learnings when checking for a duplicate", async () => {
    const input = { title: "Turbo exec format error on build", tags: [], body: "Content" };
    await learningCreate(tmp, input);
    await learningMove(tmp, "LRN-001", "archived");
    await expect(learningCreate(tmp, input)).resolves.toMatchObject({ id: "LRN-002" });
  });

  it("appends link to task when task specified", async () => {
    await taskCreate(new FileStore(tmp), {
      title: "Fix bug",
      priority: "P2",
      tags: [],
      description: "Desc",
      criteria: [],
      source: "manual",
      dependsOn: [],
    });

    await learningCreate(tmp, {
      title: "Learned something",
      tags: [],
      body: "Content",
      task: "TSK-001",
    });

    const taskFile = join(
      tmp,
      "tasks",
      "pending",
      "TSK-001-fix-bug.md",
    );
    const content = await readFile(taskFile, "utf-8");
    expect(content).toContain("LRN-001: Learned something");
  });
});
