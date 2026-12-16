export interface LearningCreateInput {
    readonly title: string;
    readonly tags: readonly string[];
    readonly body: string;
    readonly task?: string | undefined;
    readonly force?: boolean | undefined;
}
export interface SimilarLearning {
    readonly id: string;
    readonly title: string;
    readonly similarity: number;
}
export interface LearningCreateResult {
    readonly id: string;
    readonly path: string;
    readonly similar?: readonly SimilarLearning[];
}
export declare const DUPLICATE_THRESHOLD = 0.5;
export declare const SIMILAR_THRESHOLD = 0.25;
export declare const DUPLICATE_MIN_SHARED_TERMS = 3;
export declare function learningCreate(root: string, input: LearningCreateInput): Promise<LearningCreateResult>;
