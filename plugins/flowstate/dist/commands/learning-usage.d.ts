import type { UsageRecord } from "../core/usage.js";
export interface LearningUsageResult {
    readonly id: string;
    readonly title: string;
    readonly created: string;
    readonly surfaced: number;
    readonly matched: number;
    readonly lastSurfaced: string;
}
export declare function learningUsage(root: string, records: readonly UsageRecord[]): Promise<LearningUsageResult[]>;
