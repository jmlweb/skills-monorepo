import { canonicalBacklogPath } from "../core/registry.js";
import { learningList } from "./learning-list.js";
// Every active local learning with how often it reached a session, least used first, so
// the ones nobody has needed since they were written lead the list.
export async function learningUsage(root, records) {
    const backlog = canonicalBacklogPath(root);
    const local = records.filter((record) => record.backlog === backlog);
    return (await learningList(root, { scope: "local" }))
        .map((learning) => {
        const own = local.filter((record) => record.id === learning.id);
        return {
            id: learning.id,
            title: learning.title,
            created: learning.created,
            surfaced: own.length,
            matched: own.filter((record) => record.via === "match").length,
            lastSurfaced: own.map((record) => record.date).sort().at(-1) ?? "never",
        };
    })
        .sort((a, b) => a.surfaced - b.surfaced || a.created.localeCompare(b.created));
}
