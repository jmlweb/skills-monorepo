import type { BacklogStore } from "../core/store.js";
import { BLOCKABLE_BUCKETS } from "../core/store.js";
import { today } from "../core/date.js";
import { EntityNotFoundError, InvalidArgumentError } from "../core/errors.js";
import { appendToBody } from "../core/markdown.js";

export async function taskUnblock(
  store: BacklogStore,
  id: string,
  resolution?: string,
): Promise<{ path: string }> {
  // Complete tasks are excluded: rewriting their status would put an active task inside tasks/complete.
  const task = await store.find("task", id, BLOCKABLE_BUCKETS);
  if (!task) {
    throw new EntityNotFoundError(id, "tasks/{pending,active}");
  }

  const fm = { ...task.frontmatter };
  if (!fm["blocked-by"]) {
    throw new InvalidArgumentError(`Task ${id} is not blocked (no blocked-by field); nothing to unblock.`);
  }

  delete fm["blocked-by"];
  fm["status"] = fm["started"] ? "active" : "pending";

  const date = today();
  const logMsg = resolution ? `Unblocked: ${resolution}` : "Unblocked";
  const body = appendToBody(task.body, `- [${date}] ${logMsg}`);

  const saved = await store.save(task, fm, body);
  return { path: saved.path };
}
