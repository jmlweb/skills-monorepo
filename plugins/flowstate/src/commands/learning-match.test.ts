import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { learningCreate } from "./learning-create.js";
import { learningMatch } from "./learning-match.js";
import { learningMove } from "./learning-move.js";
import { setup } from "./setup.js";

let tmp: string;

const TURBO_FAILURE =
  "pnpm build\nExit code 1\n> turbo run build\n x unable to spawn child process: Exec format error (os error 8)\n ERROR run failed: command exited (1)";

beforeEach(async () => {
  tmp = await mkdtemp(join(tmpdir(), "flowstate-match-"));
  await setup(tmp, "Test");
  await learningCreate(tmp, {
    title: "pnpm build via turbo can fail with Exec format error",
    tags: ["tooling", "build", "turbo"],
    body: "turbo cannot spawn the child process: the pnpm wrapper has no shebang. Run ./node_modules/.bin/turbo directly.",
  });
  await learningCreate(tmp, {
    title: "Worktree guard rejects compound Bash commands",
    tags: ["worktree", "tooling"],
    body: "The isolation guard refuses a command it cannot prove is not git.",
  });
  await learningCreate(tmp, {
    title: "A stub for an external CLI must mirror its preconditions",
    tags: ["testing", "stubs"],
    body: "A missing file or directory must exit non-zero in the stub too, such as the real one.",
  });
});

afterEach(async () => {
  await rm(tmp, { recursive: true, force: true });
});

describe("learningMatch", () => {
  it("returns the learning written for the failure, with the terms that matched", async () => {
    const [match, ...rest] = await learningMatch(tmp, { text: TURBO_FAILURE });
    expect(rest).toEqual([]);
    expect(match).toMatchObject({ id: "LRN-001" });
    expect(match?.share).toBeGreaterThanOrEqual(0.5);
    expect(match?.matched).toEqual(expect.arrayContaining(["turbo", "exec", "format", "spawn"]));
  });

  it("returns nothing for an everyday failure that shares only common words", async () => {
    expect(
      await learningMatch(tmp, {
        text: "ls /missing\nExit code 1\nls: /missing: No such file or directory",
      }),
    ).toEqual([]);
  });

  it("returns nothing for a bare exit code or empty text", async () => {
    expect(await learningMatch(tmp, { text: "grep -rn foo src\nExit code 1" })).toEqual([]);
    expect(await learningMatch(tmp, { text: "" })).toEqual([]);
  });

  it("ignores archived learnings", async () => {
    await learningMove(tmp, "LRN-001", "archived");
    expect(await learningMatch(tmp, { text: TURBO_FAILURE })).toEqual([]);
  });

  it("finds the cause at the end of a very long output", async () => {
    const noise = "compiling module ok\n".repeat(5000);
    const [match] = await learningMatch(tmp, { text: `${noise}${TURBO_FAILURE}` });
    expect(match?.id).toBe("LRN-001");
  });
});
