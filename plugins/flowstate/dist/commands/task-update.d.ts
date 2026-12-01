import type { BacklogStore } from "../core/store.js";
export declare function parseEvidence(value: string | undefined): Record<number, string>;
export declare function parseSetPairs(pairs: readonly string[]): Record<string, string>;
export declare function taskUpdate(store: BacklogStore, id: string, updates: Record<string, string>, log?: string, checkCriteria?: readonly number[], evidence?: Readonly<Record<number, string>>): Promise<{
    path: string;
}>;
