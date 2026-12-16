export interface LearningMatchInput {
    readonly text: string;
    readonly limit?: number | undefined;
}
export interface LearningMatchResult {
    readonly id: string;
    readonly title: string;
    readonly share: number;
    readonly matched: readonly string[];
    readonly path: string;
}
export declare const MATCH_SHARE = 0.5;
export declare const MATCH_WEIGHT = 3;
export declare const MATCH_SUBJECT_TERMS = 2;
export declare function learningMatch(root: string, input: LearningMatchInput): Promise<LearningMatchResult[]>;
