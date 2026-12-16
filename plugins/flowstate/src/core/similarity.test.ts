import { describe, it, expect } from "vitest";
import { inverseDocumentFrequency, jaccard, tokenize } from "./similarity.js";

describe("tokenize", () => {
  it("splits on punctuation, lowercases, and drops stopwords and short terms", () => {
    expect([...tokenize("Fix the per-package ./node_modules/.bin/turbo -r run")]).toEqual([
      "per",
      "package",
      "node",
      "modules",
      "bin",
      "turbo",
    ]);
  });

  it("returns each term once", () => {
    expect([...tokenize("turbo Turbo TURBO")]).toEqual(["turbo"]);
  });
});

describe("jaccard", () => {
  it("is 1 for equal sets and 0 for disjoint or empty ones", () => {
    expect(jaccard(tokenize("turbo exec format"), tokenize("format exec turbo"))).toBe(1);
    expect(jaccard(tokenize("turbo exec"), tokenize("worktree guard"))).toBe(0);
    expect(jaccard(new Set(), tokenize("turbo"))).toBe(0);
  });

  it("stays bounded however long one side is", () => {
    const long = tokenize(
      "Vitest fake timers need advanceTimersByTimeAsync when the code under test awaits a promise chain inside a retry loop",
    );
    expect(jaccard(long, tokenize("Wait for CI before pushing a release tag"))).toBeLessThan(0.1);
  });
});

describe("inverseDocumentFrequency", () => {
  it("weights a term found in one document above a term found in all", () => {
    const idf = inverseDocumentFrequency([
      tokenize("pnpm turbo"),
      tokenize("pnpm vitest"),
      tokenize("pnpm worktree"),
    ]);
    expect(idf("turbo")).toBeGreaterThan(idf("pnpm"));
    expect(idf("pnpm")).toBeGreaterThan(0);
  });
});
