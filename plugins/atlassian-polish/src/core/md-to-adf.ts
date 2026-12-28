import { randomUUID } from "node:crypto";
import type { AdfDoc, AdfNode, Mark } from "./adf-types.js";
import { MarkdownConversionError } from "./errors.js";

export interface ConvertOptions {
  /** Injectable so tests get deterministic task localIds. */
  readonly newId?: () => string;
  /**
   * Turn bare issue keys of these projects into Jira smart links. ADF stores a bare key as
   * plain text; only the Markdown write path auto-links it.
   */
  readonly issueLinks?: {
    readonly baseUrl: string;
    readonly projects: readonly string[];
  };
}

const ITEM_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const TASK_RE = /^\[( |x|X)\]\s+(.*)$/;
const HEADING_RE = /^(#{1,6})\s+(.*)$/;
// CommonMark: a run of 3+ backticks or tildes; a backtick fence's info string has no backtick.
const FENCE_RE = /^\s*(?:(`{3,})([^`]*)|(~{3,})(.*))$/;
const CLOSE_FENCE_RE = /^\s*(`{3,}|~{3,})\s*$/;
const RULE_RE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const TABLE_SEP_RE = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

// An odd run of trailing backslashes: an even run is only escaped backslashes.
const BACKSLASH_BREAK_RE = /(?<!\\)(?:\\\\)*\\$/;
const SPACES_BREAK_RE = / {2,}$/;

/** The ADF schema's blockquote children this converter can emit. */
const BLOCKQUOTE_CHILDREN: ReadonlySet<string> = new Set([
  "paragraph",
  "bulletList",
  "orderedList",
  "codeBlock",
]);

/** Markdown names for error messages, where the ADF node type would not be recognized. */
const MARKDOWN_NAMES: Readonly<Record<string, string>> = {
  taskList: "checklist",
  blockquote: "nested blockquote",
};

interface Line {
  readonly text: string;
  /** 1-based, for error messages. */
  readonly no: number;
}

interface Ctx {
  readonly newId: () => string;
  readonly inBlockquote: boolean;
}

export function markdownToAdf(
  markdown: string,
  options: ConvertOptions = {},
): AdfDoc {
  const ctx: Ctx = { newId: options.newId ?? randomUUID, inBlockquote: false };
  const lines: Line[] = markdown
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, "    ")
    .split("\n")
    .map((text, i) => ({ text, no: i + 1 }));
  const content = parseBlocks(lines, ctx);
  if (content.length === 0) {
    throw new MarkdownConversionError("input has no content", 1);
  }
  const links = options.issueLinks;
  if (links && links.projects.length > 0) {
    const base = links.baseUrl.replace(/\/+$/, "");
    const keyRe = new RegExp(
      `\\b(?:${links.projects.map(escapeRe).join("|")})-\\d+\\b`,
      "g",
    );
    return {
      type: "doc",
      version: 1,
      content: content.map((n) => linkKeys(n, keyRe, base)),
    };
  }
  return { type: "doc", version: 1, content };
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Splits text nodes around issue keys; code and existing links stay as typed. */
function linkKeys(node: AdfNode, keyRe: RegExp, base: string): AdfNode {
  if (node.content) {
    return {
      ...node,
      content: node.content.flatMap((c) =>
        c.type === "text" ? splitKeys(c, keyRe, base) : [linkKeys(c, keyRe, base)],
      ),
    };
  }
  return node;
}

function splitKeys(node: AdfNode, keyRe: RegExp, base: string): AdfNode[] {
  const text = node.text ?? "";
  if (node.marks?.some((m) => m.type === "code" || m.type === "link")) {
    return [node];
  }
  const out: AdfNode[] = [];
  let last = 0;
  for (const m of text.matchAll(keyRe)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ ...node, text: text.slice(last, at) });
    out.push({ type: "inlineCard", attrs: { url: `${base}/browse/${m[0]}` } });
    last = at + m[0].length;
  }
  if (out.length === 0) return [node];
  if (last < text.length) out.push({ ...node, text: text.slice(last) });
  return out;
}

function isBlank(line: Line): boolean {
  return line.text.trim() === "";
}

function indentOf(text: string): number {
  return text.length - text.trimStart().length;
}

function isTableStart(lines: readonly Line[], i: number): boolean {
  const head = lines[i];
  const sep = lines[i + 1];
  return (
    head !== undefined &&
    sep !== undefined &&
    head.text.trim().startsWith("|") &&
    TABLE_SEP_RE.test(sep.text)
  );
}

function startsBlock(lines: readonly Line[], i: number): boolean {
  const text = lines[i]!.text;
  return (
    HEADING_RE.test(text.trim()) ||
    FENCE_RE.test(text) ||
    RULE_RE.test(text) ||
    ITEM_RE.test(text) ||
    text.trimStart().startsWith(">") ||
    isTableStart(lines, i)
  );
}

/**
 * Joins the source lines of one paragraph. A soft wrap becomes a space; a CommonMark hard
 * break keeps its marker and newline, because only parseInline knows whether it sits in a
 * code span, where it is no break.
 */
function joinLines(lines: readonly string[]): string {
  return lines
    .map((line, i) => {
      const trimmed = line.trim();
      if (i === lines.length - 1) return trimmed;
      if (BACKSLASH_BREAK_RE.test(line)) return `${trimmed}\n`;
      if (SPACES_BREAK_RE.test(line)) return `${trimmed}  \n`;
      return `${trimmed} `;
    })
    .join("");
}

/** For text that must stay on one line: drops the spaces of a hard break and its newline. */
function unwrap(value: string): string {
  return value.replace(/ *\n/g, " ");
}

interface Fence {
  /** The opening run, e.g. "````"; a closer needs the same character and at least its length. */
  readonly marker: string;
  readonly language: string;
}

function openFence(text: string): Fence | null {
  const m = FENCE_RE.exec(text);
  if (!m) return null;
  const marker = m[1] ?? m[3] ?? "";
  const info = (m[2] ?? m[4] ?? "").trim();
  return { marker, language: info.split(/\s+/)[0] ?? "" };
}

function closesFence(text: string, open: Fence): boolean {
  const run = CLOSE_FENCE_RE.exec(text)?.[1];
  return (
    run !== undefined &&
    run[0] === open.marker[0] &&
    run.length >= open.marker.length
  );
}

function misplacedInBlockquote(type: string, line: number): MarkdownConversionError {
  return new MarkdownConversionError(
    `${MARKDOWN_NAMES[type] ?? type} is not allowed inside a blockquote in ADF; move it out of the quote`,
    line,
  );
}

function parseBlockquote(quoted: readonly Line[], ctx: Ctx): AdfNode {
  const blocks = parseLocatedBlocks(quoted, { ...ctx, inBlockquote: true });
  const misplaced = blocks.find(({ node }) => !BLOCKQUOTE_CHILDREN.has(node.type));
  if (misplaced) {
    throw misplacedInBlockquote(misplaced.node.type, misplaced.line);
  }
  return { type: "blockquote", content: blocks.map(({ node }) => node) };
}

interface LocatedBlock {
  readonly node: AdfNode;
  /** Line the block starts on, for error messages. */
  readonly line: number;
}

function parseBlocks(lines: readonly Line[], ctx: Ctx): AdfNode[] {
  return parseLocatedBlocks(lines, ctx).map(({ node }) => node);
}

function parseLocatedBlocks(lines: readonly Line[], ctx: Ctx): LocatedBlock[] {
  const out: LocatedBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (isBlank(line)) {
      i++;
      continue;
    }

    if (FENCE_RE.test(line.text)) {
      const { node, next } = parseFence(lines, i);
      out.push({ node, line: line.no });
      i = next;
      continue;
    }

    const heading = HEADING_RE.exec(line.text.trim());
    if (heading) {
      const text = heading[2]!.replace(/\s+#+\s*$/, "").trim();
      out.push({
        node: {
          type: "heading",
          attrs: { level: heading[1]!.length },
          content: parseInline(text, []),
        },
        line: line.no,
      });
      i++;
      continue;
    }

    if (RULE_RE.test(line.text)) {
      out.push({ node: { type: "rule" }, line: line.no });
      i++;
      continue;
    }

    if (isTableStart(lines, i)) {
      const { node, next } = parseTable(lines, i);
      out.push({ node, line: line.no });
      i = next;
      continue;
    }

    if (line.text.trimStart().startsWith(">")) {
      const quoted: Line[] = [];
      while (
        i < lines.length &&
        !isBlank(lines[i]!) &&
        lines[i]!.text.trimStart().startsWith(">")
      ) {
        const l = lines[i]!;
        quoted.push({
          text: l.text.trimStart().replace(/^>\s?/, ""),
          no: l.no,
        });
        i++;
      }
      out.push({ node: parseBlockquote(quoted, ctx), line: line.no });
      continue;
    }

    if (ITEM_RE.test(line.text)) {
      const { node, next } = parseList(lines, i, indentOf(line.text), ctx);
      out.push({ node, line: line.no });
      i = next;
      continue;
    }

    const para: string[] = [];
    while (i < lines.length && !isBlank(lines[i]!)) {
      if (para.length > 0 && startsBlock(lines, i)) break;
      para.push(lines[i]!.text);
      i++;
    }
    out.push({
      node: { type: "paragraph", content: parseInline(joinLines(para), []) },
      line: line.no,
    });
  }
  return out;
}

/**
 * Reads a fenced block opened at `start`. Body lines lose at most the opening
 * fence's indent (CommonMark), so a fence nested in a list keeps its own indentation.
 */
function parseFence(
  lines: readonly Line[],
  start: number,
): { node: AdfNode; next: number } {
  const open = lines[start]!;
  const fence = openFence(open.text)!;
  const strip = indentOf(open.text);
  const body: string[] = [];
  let i = start + 1;
  while (i < lines.length && !closesFence(lines[i]!.text, fence)) {
    const raw = lines[i]!.text;
    body.push(raw.slice(Math.min(strip, indentOf(raw))));
    i++;
  }
  if (i >= lines.length) {
    throw new MarkdownConversionError("unclosed code fence", open.no);
  }
  const code = body.join("\n");
  return {
    node: {
      type: "codeBlock",
      ...(fence.language ? { attrs: { language: fence.language } } : {}),
      ...(code ? { content: [{ type: "text", text: code }] } : {}),
    },
    next: i + 1,
  };
}

type ListKind = "bullet" | "ordered" | "task";

function itemKind(text: string): ListKind {
  const m = ITEM_RE.exec(text)!;
  if (/^\d/.test(m[2]!)) return "ordered";
  return TASK_RE.test(m[3]!) ? "task" : "bullet";
}

function parseList(
  lines: readonly Line[],
  start: number,
  base: number,
  ctx: Ctx,
): { node: AdfNode; next: number } {
  const kind = itemKind(lines[start]!.text);
  // Checked here, not in parseBlockquote, which sees only the outermost list.
  if (kind === "task" && ctx.inBlockquote) {
    throw misplacedInBlockquote("taskList", lines[start]!.no);
  }
  const firstNumber = /^\d+/.exec(ITEM_RE.exec(lines[start]!.text)![2]!);
  const items: AdfNode[] = [];
  let i = start;

  while (i < lines.length) {
    const line = lines[i]!;
    const m = ITEM_RE.exec(line.text);
    if (!m || indentOf(line.text) !== base || itemKind(line.text) !== kind) {
      break;
    }

    let body = m[3]!;
    let state: "TODO" | "DONE" | undefined;
    if (kind === "task") {
      const t = TASK_RE.exec(body)!;
      state = t[1] === " " ? "TODO" : "DONE";
      body = t[2]!;
    }
    i++;

    const nested: AdfNode[] = [];
    const continuation: string[] = [body];
    for (;;) {
      const next = lines[i];
      if (next === undefined) break;
      if (isBlank(next)) {
        // A blank line only continues the list when another item follows.
        let k = i;
        while (k < lines.length && isBlank(lines[k]!)) k++;
        const after = lines[k];
        if (
          after !== undefined &&
          ITEM_RE.test(after.text) &&
          indentOf(after.text) >= base
        ) {
          i = k;
        }
        break;
      }
      const indent = indentOf(next.text);
      if (indent > base && ITEM_RE.test(next.text)) {
        const sub = parseList(lines, i, indent, ctx);
        nested.push(sub.node);
        i = sub.next;
        continue;
      }
      if (indent > base && FENCE_RE.test(next.text)) {
        const sub = parseFence(lines, i);
        nested.push(sub.node);
        i = sub.next;
        continue;
      }
      if (indent > base && nested.length === 0) {
        continuation.push(next.text);
        i++;
        continue;
      }
      break;
    }

    const inline = parseInline(joinLines(continuation), []);
    if (kind === "task") {
      if (nested.length > 0) {
        throw new MarkdownConversionError(
          "nested content under a checklist item is not supported",
          line.no,
        );
      }
      items.push({
        type: "taskItem",
        attrs: { localId: ctx.newId(), state },
        content: inline,
      });
    } else {
      items.push({
        type: "listItem",
        content: [{ type: "paragraph", content: inline }, ...nested],
      });
    }
  }

  if (kind === "task") {
    return {
      node: {
        type: "taskList",
        attrs: { localId: ctx.newId() },
        content: items,
      },
      next: i,
    };
  }
  if (kind === "ordered") {
    const order = firstNumber ? Number(firstNumber[0]) : 1;
    return {
      node: {
        type: "orderedList",
        ...(order !== 1 ? { attrs: { order } } : {}),
        content: items,
      },
      next: i,
    };
  }
  return { node: { type: "bulletList", content: items }, next: i };
}

function splitRow(text: string): string[] {
  let s = text.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const cells: string[] = [];
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (c === "\\" && s[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (c === "|") {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += c;
    }
  }
  cells.push(cur.trim());
  return cells;
}

/**
 * A row wider than its header is most often an unescaped `|`; GFM would drop the
 * extra cells, but this converter writes real Jira descriptions, so it refuses
 * instead. Trailing empty cells (a stray `|`) carry nothing and are ignored.
 */
function fitRow(cells: readonly string[], width: number, no: number): string[] {
  let end = cells.length;
  while (end > width && cells[end - 1] === "") end--;
  if (end > width) {
    throw new MarkdownConversionError(
      `table row has ${end} cells but the header has ${width}; escape literal pipes as \\| or add header columns`,
      no,
    );
  }
  return cells.slice(0, end);
}

function parseTable(
  lines: readonly Line[],
  start: number,
): { node: AdfNode; next: number } {
  const header = splitRow(lines[start]!.text);
  const width = header.length;
  const rows: string[][] = [];
  let i = start + 2;
  while (
    i < lines.length &&
    !isBlank(lines[i]!) &&
    lines[i]!.text.includes("|")
  ) {
    rows.push(fitRow(splitRow(lines[i]!.text), width, lines[i]!.no));
    i++;
  }
  const toRow = (cells: readonly string[], kind: string): AdfNode => ({
    type: "tableRow",
    content: Array.from({ length: width }, (_, c) => {
      const inline = parseInline(cells[c] ?? "", []);
      return {
        type: kind,
        attrs: {},
        content: [
          {
            type: "paragraph",
            ...(inline.length > 0 ? { content: inline } : {}),
          },
        ],
      };
    }),
  });
  return {
    node: {
      type: "table",
      attrs: { isNumberColumnEnabled: false, layout: "default" },
      content: [
        toRow(header, "tableHeader"),
        ...rows.map((r) => toRow(r, "tableCell")),
      ],
    },
    next: i,
  };
}

function text(value: string, marks: readonly Mark[]): AdfNode {
  return marks.length > 0
    ? { type: "text", text: value, marks }
    : { type: "text", text: value };
}

const isAlnum = (c: string | undefined): boolean =>
  c !== undefined && /[A-Za-z0-9]/.test(c);

/**
 * ADF forbids `code` combined with strong/em/strike; only `link` may share a
 * node with it, so other marks are dropped inside code spans.
 */
function codeMarks(marks: readonly Mark[]): Mark[] {
  return [...marks.filter((m) => m.type === "link"), { type: "code" }];
}

const LINK_OPEN_RE = /^\[([^\]]+)\]\(/;
const LINK_CLOSE_RE = /^(?:\s+"[^"]*")?\)/;
const LINK_FALLBACK_RE = /^\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/;

interface LinkMatch {
  readonly label: string;
  readonly href: string;
  /** Characters consumed from the source, including the closing `)`. */
  readonly length: number;
}

/**
 * CommonMark lets a destination hold balanced parentheses (`/wiki/Foo_(bar)`),
 * so the destination ends at the first unmatched `)` or whitespace. When the
 * balanced scan finds no closing `)`, the pre-existing first-`)` regex applies,
 * so unbalanced input keeps its old reading.
 */
function matchLink(s: string): LinkMatch | undefined {
  const open = LINK_OPEN_RE.exec(s);
  if (!open) return undefined;
  const start = open[0].length;
  let depth = 0;
  let i = start;
  for (; i < s.length; i++) {
    const c = s[i]!;
    if (/\s/.test(c)) break;
    if (c === "(") depth++;
    else if (c === ")") {
      if (depth === 0) break;
      depth--;
    }
  }
  const close = LINK_CLOSE_RE.exec(s.slice(i));
  if (i > start && depth === 0 && close) {
    return { label: open[1]!, href: s.slice(start, i), length: i + close[0].length };
  }
  const legacy = LINK_FALLBACK_RE.exec(s);
  return legacy ? { label: legacy[1]!, href: legacy[2]!, length: legacy[0].length } : undefined;
}

function parseInline(src: string, marks: readonly Mark[]): AdfNode[] {
  const out: AdfNode[] = [];
  let buf = "";
  const flush = (): void => {
    if (buf) out.push(text(buf, marks));
    buf = "";
  };
  const hasLink = marks.some((m) => m.type === "link");

  let i = 0;
  while (i < src.length) {
    const c = src[i]!;

    if (c === "\n") {
      buf = buf.trimEnd();
      flush();
      out.push({ type: "hardBreak" });
      i++;
      continue;
    }

    if (c === "\\" && src[i + 1] === "\n") {
      i++;
      continue;
    }

    if (c === "\\" && i + 1 < src.length && /[\\`*_{}[\]()#+\-.!|~>]/.test(src[i + 1]!)) {
      buf += src[i + 1];
      i += 2;
      continue;
    }

    if (c === "`") {
      const end = src.indexOf("`", i + 1);
      if (end > i + 1) {
        flush();
        out.push(text(unwrap(src.slice(i + 1, end)), codeMarks(marks)));
        i = end + 1;
        continue;
      }
    }

    const two = src.slice(i, i + 2);
    if (two === "**" || two === "__" || two === "~~") {
      const end = src.indexOf(two, i + 2);
      if (end > i + 2 && !/\s/.test(src[i + 2]!)) {
        flush();
        const mark: Mark = { type: two === "~~" ? "strike" : "strong" };
        out.push(...parseInline(src.slice(i + 2, end), [...marks, mark]));
        i = end + 2;
        continue;
      }
    }

    if ((c === "*" || c === "_") && src[i + 1] !== c && !/\s/.test(src[i + 1] ?? " ")) {
      if (c === "*" || !isAlnum(src[i - 1])) {
        let end = -1;
        for (let j = i + 2; j < src.length; j++) {
          if (src[j] !== c || src[j + 1] === c || src[j - 1] === c) continue;
          if (/\s/.test(src[j - 1]!)) continue;
          if (c === "_" && isAlnum(src[j + 1])) continue;
          end = j;
          break;
        }
        if (end > i + 1) {
          flush();
          out.push(
            ...parseInline(src.slice(i + 1, end), [...marks, { type: "em" }]),
          );
          i = end + 1;
          continue;
        }
      }
    }

    if (c === "[" && !hasLink) {
      const m = matchLink(src.slice(i));
      if (m?.href.startsWith("mention:")) {
        // [@Name](mention:<accountId>) → real ADF mention; plain text can't notify.
        flush();
        const name = unwrap(m.label).replace(/^@/, "");
        out.push({
          type: "mention",
          attrs: { id: m.href.slice("mention:".length), text: `@${name}` },
        });
        i += m.length;
        continue;
      }
      if (m) {
        flush();
        out.push(
          ...parseInline(m.label, [
            ...marks,
            { type: "link", attrs: { href: m.href } },
          ]),
        );
        i += m.length;
        continue;
      }
    }

    if (c === "h" && !hasLink && !isAlnum(src[i - 1])) {
      const m = /^https?:\/\/(?:(?!\\\n)[^\s<>])+/.exec(src.slice(i));
      if (m) {
        const url = m[0].replace(/[.,;:!?)]+$/, "");
        flush();
        out.push(text(url, [...marks, { type: "link", attrs: { href: url } }]));
        i += url.length;
        continue;
      }
    }

    buf += c;
    i++;
  }
  flush();
  return out;
}
