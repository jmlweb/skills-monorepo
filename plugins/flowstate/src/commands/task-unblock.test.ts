import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { taskUnblock } from "./task-unblock.js";
import { taskCreate } from "./task-create.js";
import { taskMove } from "./task-move.js";
import { taskBlock } from "./task-block.js";
import { setup } from "./setup.js";
import { readEntity } from "../core/fs.js";
import { FileStore } from "../core/file-store.js";
import { EntityNotFoundError, InvalidArgumentError } from "../core/errors.js";

let tmp: string;

beforeEach(async () => {
  tmp = await mkdtemp(join(tmpdir(), "flowstate-test-"));
  await setup(tmp, "Test");
});

afterEach(async () => {
  await rm(tmp, { recursive: true, force: true });
});

describe("taskUnblock", () => {
  it("restores active status for started task", async () => {
    await taskCreate(new FileStore(tmp), {
      title: "Fix bug",
      priority: "P2",
      tags: [],
      description: "",
      criteria: [],
      source: "manual",
      dependsOn: [],
    });
    await taskMove(new FileStore(tmp), "TSK-001", "active");
    await taskBlock(new FileStore(tmp), "TSK-001", "waiting");

    const result = await taskUnblock(new FileStore(tmp), "TSK-001", "API ready");

    const doc = await readEntity(result.path);
    const fm = doc.frontmatter as Record<string, unknown>;
    expect(fm["status"]).toBe("active");
    expect(fm["blocked-by"]).toBeUndefined();
    expect(doc.body).toContain("Unblocked: API ready");
  });

  it("restores pending status for unstarted task", async () => {
    await taskCreate(new FileStore(tmp), {
      title: "Fix bug",
      priority: "P2",
      tags: [],
      description: "",
      criteria: [],
      source: "manual",
      dependsOn: [],
    });
    await taskBlock(new FileStore(tmp), "TSK-001", "waiting");

    const result = await taskUnblock(new FileStore(tmp), "TSK-001");

    const doc = await readEntity(result.path);
    const fm = doc.frontmatter as Record<string, unknown>;
    expect(fm["status"]).toBe("pending");
  });

  it("rejects a complete task with EntityNotFoundError and leaves its file unchanged", async () => {
    await createTask();
    await taskMove(new FileStore(tmp), "TSK-001", "active");
    const completed = await taskMove(new FileStore(tmp), "TSK-001", "complete");
    const before = await readFile(completed.path, "utf8");

    await expect(taskUnblock(new FileStore(tmp), "TSK-001")).rejects.toThrow(EntityNotFoundError);

    expect(await readFile(completed.path, "utf8")).toBe(before);
  });

  it("rejects a task without blocked-by and appends no log line", async () => {
    const created = await createTask();
    const before = await readFile(created.path, "utf8");

    await expect(taskUnblock(new FileStore(tmp), "TSK-001")).rejects.toThrow(InvalidArgumentError);
    await expect(taskUnblock(new FileStore(tmp), "TSK-001")).rejects.toThrow(/not blocked/);

    const after = await readFile(created.path, "utf8");
    expect(after).toBe(before);
    expect(after).not.toContain("Unblocked");
  });
});

const createTask = () =>
  taskCreate(new FileStore(tmp), {
    title: "Fix bug",
    priority: "P2",
    tags: [],
    description: "",
    criteria: [],
    source: "manual",
    dependsOn: [],
  });
