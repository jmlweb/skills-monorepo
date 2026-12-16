import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { today } from "../core/date.js";
import { titleToSlug } from "../core/slug.js";
import { learningsDir, taskDir } from "../core/paths.js";
import { ensureDir, findEntityFile, writeEntity } from "../core/fs.js";
import { appendToSection, hasSection } from "../core/markdown.js";
import { DuplicateLearningError } from "../core/errors.js";
import { jaccard, tokenize } from "../core/similarity.js";
import { learningList } from "./learning-list.js";
import { nextId } from "./next-id.js";
import { indexRebuild } from "./index-rebuild.js";
// Title-term Jaccard. Calibrated on this repo's backlog: the two near-identical turbo
// learnings (LRN-071, LRN-075) score 0.67, and no pair of distinct insights reaches 0.5.
export const DUPLICATE_THRESHOLD = 0.5;
export const SIMILAR_THRESHOLD = 0.25;
// Two-word titles reach 0.5 on one shared word ("Redis timeouts" / "Redis eviction"), so a
// ratio alone cannot call a short title a duplicate.
export const DUPLICATE_MIN_SHARED_TERMS = 3;
async function scoreAgainstExisting(root, title) {
    const terms = tokenize(title);
    const normalized = title.trim().toLowerCase();
    return (await learningList(root, { scope: "local" }))
        .map((learning) => {
        const other = tokenize(learning.title);
        const exact = jaccard(terms, other);
        const shared = [...terms].filter((term) => other.has(term)).length;
        return {
            id: learning.id,
            title: learning.title,
            exact,
            similarity: Math.round(exact * 100) / 100,
            isDuplicate: learning.title.trim().toLowerCase() === normalized ||
                (exact >= DUPLICATE_THRESHOLD && shared >= DUPLICATE_MIN_SHARED_TERMS),
        };
    })
        .filter((learning) => learning.isDuplicate || learning.exact >= SIMILAR_THRESHOLD)
        .sort((a, b) => Number(b.isDuplicate) - Number(a.isDuplicate) || b.similarity - a.similarity);
}
const TASK_SEARCH_DIRS = ["pending", "active", "complete"];
export async function learningCreate(root, input) {
    const scored = await scoreAgainstExisting(root, input.title);
    const duplicate = scored.find((learning) => learning.isDuplicate);
    if (input.force !== true && duplicate !== undefined) {
        throw new DuplicateLearningError(duplicate.id, duplicate.title, duplicate.similarity);
    }
    const similar = scored.map(({ id, title, similarity }) => ({
        id,
        title,
        similarity,
    }));
    const id = await nextId(root, "learning");
    const slug = titleToSlug(input.title);
    const dir = join(learningsDir(root), `${id}-${slug}`);
    const filePath = join(dir, "index.md");
    const date = today();
    await ensureDir(dir);
    const frontmatter = {
        id,
        title: input.title,
        status: "active",
        tags: [...input.tags],
        task: input.task ?? "",
        created: date,
    };
    await writeEntity(filePath, frontmatter, `\n${input.body}`);
    await indexRebuild(root, "learnings");
    if (input.task) {
        await appendLearningToTask(root, input.task, id, input.title);
    }
    return { id, path: filePath, ...(similar.length > 0 ? { similar } : {}) };
}
async function appendLearningToTask(root, taskId, learningId, title) {
    for (const status of TASK_SEARCH_DIRS) {
        const dir = taskDir(root, status);
        const fileName = await findEntityFile(dir, taskId);
        if (!fileName)
            continue;
        const filePath = join(dir, fileName);
        const content = await readFile(filePath, "utf-8");
        if (!hasSection(content, "Learnings"))
            return;
        const updated = appendToSection(content, "Learnings", `- ${learningId}: ${title}`);
        await writeFile(filePath, updated, "utf-8");
        return;
    }
}
