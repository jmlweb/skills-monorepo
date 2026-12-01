import type { BacklogStore } from "../core/store.js";
import { BUCKETS } from "../core/store.js";
import { validatePriority, validateTitle } from "../core/types.js";
import { today } from "../core/date.js";
import {
  EntityNotFoundError,
  InvalidArgumentError,
  SectionNotFoundError,
} from "../core/errors.js";
import { appendToSection, hasSection, tickCriteria } from "../core/markdown.js";

export function parseEvidence(value: string | undefined): Record<number, string> {
  if (value === undefined) return {};
  const usage = `Invalid --evidence value. Use a JSON object keyed by criterion number, e.g. --evidence '{"2":"pnpm test → exit 0"}'.`;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new InvalidArgumentError(usage);
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new InvalidArgumentError(usage);
  }
  const result: Record<number, string> = {};
  for (const [key, proof] of Object.entries(parsed)) {
    if (!/^\d+$/.test(key) || typeof proof !== "string" || proof.trim() === "") {
      throw new InvalidArgumentError(usage);
    }
    result[Number(key)] = proof;
  }
  return result;
}

// A key holding ":" or whitespace reads back from YAML as a different key, so "priority:P9=x"
// would slip past the priority and status guards below (RPT-035).
const FRONTMATTER_KEY = /^[A-Za-z][A-Za-z0-9_-]*$/;

function validateSetKey(key: string): void {
  if (!FRONTMATTER_KEY.test(key)) {
    throw new InvalidArgumentError(
      `Invalid --set key "${key}": use a plain identifier (letters, digits, - or _), e.g. --set priority=P1.`,
    );
  }
}

export function parseSetPairs(pairs: readonly string[]): Record<string, string> {
  const updates: Record<string, string> = {};
  for (const pair of pairs) {
    const eqIdx = pair.indexOf("=");
    if (eqIdx === -1) {
      throw new InvalidArgumentError(
        `Invalid --set value "${pair}": expected key=value, e.g. --set priority=P1.`,
      );
    }
    const key = pair.slice(0, eqIdx).trim();
    validateSetKey(key);
    updates[key] = pair.slice(eqIdx + 1).trim();
  }
  return updates;
}

// Every reader treats a non-array as an empty list, so a raw "x,y" string would silently drop
// the tags (RPT-034); split it the way task-create splits --tags and --depends-on.
const LIST_FIELDS: ReadonlySet<string> = new Set(["tags", "depends-on"]);

const toList = (value: string): string[] =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item !== "");

export async function taskUpdate(
  store: BacklogStore,
  id: string,
  updates: Record<string, string>,
  log?: string,
  checkCriteria: readonly number[] = [],
  evidence: Readonly<Record<number, string>> = {},
): Promise<{ path: string }> {
  const task = await store.find("task", id, BUCKETS.task);
  if (!task) {
    throw new EntityNotFoundError(id, "tasks/{pending,active,complete}");
  }

  for (const [key, value] of Object.entries(updates)) {
    validateSetKey(key);
    if (key === "status" || key === "blocked-by") {
      throw new InvalidArgumentError(
        `Cannot set "${key}" via task-update. Use task-move for status transitions or task-block/task-unblock for blocking.`,
      );
    }
    // The ID is the file name and the index key; rewriting it would leave two tasks sharing one.
    if (key === "id") {
      throw new InvalidArgumentError(
        `Cannot set "id" via task-update: the ID is assigned on creation and identifies the task file.`,
      );
    }
    if (key === "priority") validatePriority(value);
    if (key === "title") validateTitle(value);
  }

  for (const key of Object.keys(evidence)) {
    if (!checkCriteria.includes(Number(key))) {
      throw new InvalidArgumentError(
        `--evidence key "${key}" is not in --check. Evidence can only be attached to criteria ticked in the same call.`,
      );
    }
  }

  const fm = { ...task.frontmatter };

  for (const [key, value] of Object.entries(updates)) {
    fm[key] = LIST_FIELDS.has(key) ? toList(value) : value;
  }

  let body = task.body;
  if (checkCriteria.length > 0) {
    if (!hasSection(body, "Acceptance Criteria")) {
      throw new SectionNotFoundError(id, "Acceptance Criteria");
    }
    body = tickCriteria(body, checkCriteria, evidence, today());
  }

  const logLines = (log ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (logLines.length > 0) {
    if (!hasSection(body, "Progress Log")) {
      throw new SectionNotFoundError(id, "Progress Log");
    }
    const date = today();
    for (const line of logLines) {
      body = appendToSection(body, "Progress Log", `- [${date}] ${line}`);
    }
  }

  const saved = await store.save(task, fm, body);
  return { path: saved.path };
}
