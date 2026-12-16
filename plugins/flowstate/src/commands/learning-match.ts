import { join } from "node:path";
import { listLearningFiles } from "../core/fs.js";
import { learningsDir } from "../core/paths.js";
import { inverseDocumentFrequency, tokenize } from "../core/similarity.js";
import { learningList } from "./learning-list.js";

export interface LearningMatchInput {
  // Raw text to recognise a known problem in: a failed command plus its error output.
  readonly text: string;
  readonly limit?: number | undefined;
}

export interface LearningMatchResult {
  readonly id: string;
  readonly title: string;
  // idf-weighted share of the text's terms that the learning contains, 0..1.
  readonly share: number;
  readonly matched: readonly string[];
  // The learning's file, so the caller can read the fix without a second lookup.
  readonly path: string;
}

// Calibrated on two real backlogs (77 and 64 learnings) with ten failure texts: the five
// with a learning written for them scored share 0.50-0.79 and weight 3.2-6.2; the five
// without scored below one bound or the other (`ls: No such file` reaches share 0.74 on
// four everyday words, which is what the weight bound is for).
export const MATCH_SHARE = 0.5;
// Matched weight in units of the rarest possible term: about three terms only this
// learning uses, or more that several share.
export const MATCH_WEIGHT = 3;
// In a backlog of a few learnings every word is rare, so weight alone lets a body that
// mentions "missing file or directory" in passing match any ENOENT. The title and tags
// say what a learning is about: the text must touch them.
export const MATCH_SUBJECT_TERMS = 2;

// Every failed Bash call carries an `Exit code N` line; it says nothing about the cause.
const BOILERPLATE: ReadonlySet<string> = new Set(["exit", "code"]);

// Error output can run to megabytes; the cause is almost always near the start or the end.
const MAX_TEXT = 20_000;

function clip(text: string): string {
  if (text.length <= MAX_TEXT) return text;
  return `${text.slice(0, MAX_TEXT / 2)}\n${text.slice(-MAX_TEXT / 2)}`;
}

// Inverse of learning-search: the caller has no query, only what went wrong. A learning
// matches when it accounts for most of the text's distinctive terms.
export async function learningMatch(
  root: string,
  input: LearningMatchInput,
): Promise<LearningMatchResult[]> {
  const textTerms = [...tokenize(clip(input.text))].filter((term) => !BOILERPLATE.has(term));
  if (textTerms.length === 0) return [];

  const learnings = (await learningList(root, { scope: "local" })).map((learning) => {
    const subject = tokenize(`${learning.title} ${learning.tags.join(" ")}`);
    return {
      id: learning.id,
      title: learning.title,
      subject,
      terms: new Set([...subject, ...tokenize(learning.body)]),
    };
  });
  const idf = inverseDocumentFrequency(learnings.map((learning) => learning.terms));
  const weight = (terms: readonly string[]) => terms.reduce((sum, term) => sum + idf(term), 0);
  const textWeight = weight(textTerms);
  const rarest = Math.log(1 + learnings.length);

  const dirs = await listLearningFiles(learningsDir(root));
  const pathOf = (id: string) =>
    join(learningsDir(root), dirs.find((dir) => dir.startsWith(`${id}-`)) ?? id, "index.md");

  return learnings
    .map(({ id, title, subject, terms }) => {
      const matched = textTerms.filter((term) => terms.has(term));
      return {
        id,
        title,
        matched,
        matchedWeight: weight(matched),
        onSubject: matched.filter((term) => subject.has(term)).length,
      };
    })
    .filter(
      ({ matchedWeight, onSubject }) =>
        matchedWeight / textWeight >= MATCH_SHARE &&
        matchedWeight / rarest >= MATCH_WEIGHT &&
        onSubject >= MATCH_SUBJECT_TERMS,
    )
    .sort((a, b) => b.matchedWeight - a.matchedWeight)
    .slice(0, input.limit ?? 1)
    .map(({ id, title, matched, matchedWeight }) => ({
      id,
      title,
      share: Math.round((matchedWeight / textWeight) * 100) / 100,
      matched,
      path: pathOf(id),
    }));
}
