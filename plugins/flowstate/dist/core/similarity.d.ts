export declare const STOPWORDS: ReadonlySet<string>;
export declare function tokenize(text: string): Set<string>;
export declare function jaccard(a: ReadonlySet<string>, b: ReadonlySet<string>): number;
export declare function inverseDocumentFrequency(documents: readonly ReadonlySet<string>[]): (term: string) => number;
