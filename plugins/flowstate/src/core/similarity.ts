export const STOPWORDS: ReadonlySet<string> = new Set([
  "a", "an", "the", "in", "on", "at", "to", "for", "of", "with", "by",
  "from", "as", "is", "it", "and", "or", "not", "be", "if", "so", "no", "up",
  "add", "fix", "update", "implement", "create", "remove", "change", "set",
  "use", "make", "ensure", "support", "handle", "move", "run", "get", "check",
]);

// Splits on every non-alphanumeric character, so `per-package` and `./node_modules/.bin`
// compare by their words and punctuation never makes two titles look different.
export function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((term) => term.length > 2 && !STOPWORDS.has(term)),
  );
}

// Shared terms over all terms: bounded to 0..1 whatever the length of either text, which an
// additive score is not (a long title reached any fixed threshold against unrelated text).
export function jaccard(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const term of a) if (b.has(term)) shared++;
  return shared / (a.size + b.size - shared);
}

// Rare terms identify a document; terms most documents share say little. Smoothed so a
// term present in every document still counts for something in a tiny corpus.
export function inverseDocumentFrequency(
  documents: readonly ReadonlySet<string>[],
): (term: string) => number {
  const frequency = new Map<string, number>();
  for (const terms of documents) {
    for (const term of terms) frequency.set(term, (frequency.get(term) ?? 0) + 1);
  }
  return (term) => Math.log(1 + documents.length / (frequency.get(term) ?? 1));
}
