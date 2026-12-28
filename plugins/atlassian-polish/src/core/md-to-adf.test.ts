import { describe, expect, it } from "vitest";
import { markdownToAdf } from "./md-to-adf.js";
import { MarkdownConversionError } from "./errors.js";

function ids(): () => string {
  let n = 0;
  return () => `id-${++n}`;
}

const convert = (md: string) => markdownToAdf(md, { newId: ids() }).content;

describe("markdownToAdf", () => {
  it("wraps content in a versioned doc", () => {
    expect(markdownToAdf("hi")).toEqual({
      type: "doc",
      version: 1,
      content: [{ type: "paragraph", content: [{ type: "text", text: "hi" }] }],
    });
  });

  it("rejects empty input instead of returning an empty doc", () => {
    expect(() => markdownToAdf("  \n\n")).toThrow(MarkdownConversionError);
  });

  it("converts headings and joins soft-wrapped paragraph lines", () => {
    expect(convert("## Problem\n\nfirst line\nsecond line")).toEqual([
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Problem" }],
      },
      {
        type: "paragraph",
        content: [{ type: "text", text: "first line second line" }],
      },
    ]);
  });

  it.each([
    ["two trailing spaces", "first  \nsecond"],
    ["more than two trailing spaces", "first    \nsecond"],
    ["a trailing backslash", "first\\\nsecond"],
    ["two trailing spaces and CRLF", "first  \r\nsecond"],
  ])("turns %s into a hardBreak inside the paragraph", (_, md) => {
    expect(convert(md)).toEqual([
      { type: "paragraph", content: [t("first"), br, t("second")] },
    ]);
  });

  it.each([
    ["one trailing space", "first \nsecond", "first second"],
    ["an escaped backslash", "first\\\\\nsecond", "first\\ second"],
    ["trailing spaces on the last line", "first  ", "first"],
    ["a backslash on the last line", "first\\", "first\\"],
  ])("does not break on %s", (_, md, text) => {
    expect(convert(md)).toEqual([{ type: "paragraph", content: [t(text)] }]);
  });

  it("keeps a backslash followed by two spaces, which only the spaces turn into a break", () => {
    expect(convert("first\\  \nsecond")).toEqual([
      { type: "paragraph", content: [t("first\\"), br, t("second")] },
    ]);
  });

  it("breaks lines inside list items, checklist items and blockquotes", () => {
    const [list, tasks, quote] = convert(
      "- a  \n  b\n\n- [ ] c\\\n  d\n\n> e  \n> f",
    );
    expect(list?.content?.[0]?.content?.[0]?.content).toEqual([t("a"), br, t("b")]);
    expect(tasks?.content?.[0]?.content).toEqual([t("c"), br, t("d")]);
    expect(quote?.content?.[0]?.content).toEqual([t("e"), br, t("f")]);
  });

  it("keeps marks on both sides of a break", () => {
    const strong = { marks: [{ type: "strong" }] };
    const [p] = convert("**a  \nb**\\\nc");
    expect(p?.content).toEqual([
      { ...t("a"), ...strong },
      br,
      { ...t("b"), ...strong },
      br,
      t("c"),
    ]);
  });

  it("leaves the breaking backslash out of a bare URL", () => {
    const [p] = convert("https://x.test/1\\\nnext");
    expect(p?.content).toEqual([
      {
        ...t("https://x.test/1"),
        marks: [{ type: "link", attrs: { href: "https://x.test/1" } }],
      },
      br,
      t("next"),
    ]);
  });

  it.each([
    ["spaces", "`a  \nb`", "a b"],
    ["a backslash", "`a\\\nb`", "a\\ b"],
  ])("does not break inside a code span after %s", (_, md, code) => {
    expect(convert(md)).toEqual([
      { type: "paragraph", content: [{ ...t(code), marks: [{ type: "code" }] }] },
    ]);
  });

  it("keeps a mention name on one line", () => {
    const [p] = convert("[@Ana  \nLópez](mention:42)");
    expect(p?.content).toEqual([
      { type: "mention", attrs: { id: "42", text: "@Ana López" } },
    ]);
  });

  it("applies code, strong, em, strike and link marks", () => {
    const [p] = convert(
      "a `x` **b** *c* ~~d~~ [e](https://x.test/1) https://y.test/2.",
    );
    expect(p?.content).toEqual([
      { type: "text", text: "a " },
      { type: "text", text: "x", marks: [{ type: "code" }] },
      { type: "text", text: " " },
      { type: "text", text: "b", marks: [{ type: "strong" }] },
      { type: "text", text: " " },
      { type: "text", text: "c", marks: [{ type: "em" }] },
      { type: "text", text: " " },
      { type: "text", text: "d", marks: [{ type: "strike" }] },
      { type: "text", text: " " },
      {
        type: "text",
        text: "e",
        marks: [{ type: "link", attrs: { href: "https://x.test/1" } }],
      },
      { type: "text", text: " " },
      {
        type: "text",
        text: "https://y.test/2",
        marks: [{ type: "link", attrs: { href: "https://y.test/2" } }],
      },
      { type: "text", text: "." },
    ]);
  });

  it("keeps balanced parentheses in a link destination", () => {
    const [p] = convert('See [docs](https://x.y/a_(b)) and [t](https://x.y/c_(d) "title") now');
    expect(p?.content).toEqual([
      t("See "),
      { type: "text", text: "docs", marks: [{ type: "link", attrs: { href: "https://x.y/a_(b)" } }] },
      t(" and "),
      { type: "text", text: "t", marks: [{ type: "link", attrs: { href: "https://x.y/c_(d)" } }] },
      t(" now"),
    ]);
  });

  it("reads an unbalanced link destination up to the first ) as before", () => {
    const [p] = convert("[a](https://x.y/(b) tail");
    expect(p?.content).toEqual([
      { type: "text", text: "a", marks: [{ type: "link", attrs: { href: "https://x.y/(b" } }] },
      t(" tail"),
    ]);
  });

  it("turns [@Name](mention:<id>) into a mention node, in lists too", () => {
    const [list] = convert("- Owners: [@Ana López](mention:712020:abc), [Bo](mention:42)");
    expect(list?.content?.[0]?.content?.[0]?.content).toEqual([
      { type: "text", text: "Owners: " },
      { type: "mention", attrs: { id: "712020:abc", text: "@Ana López" } },
      { type: "text", text: ", " },
      { type: "mention", attrs: { id: "42", text: "@Bo" } },
    ]);
  });

  it("links bare issue keys of the given projects as inlineCards", () => {
    const opts = {
      newId: ids(),
      issueLinks: { baseUrl: "https://acme.atlassian.net/", projects: ["PROJ", "OPS"] },
    };
    const [p, t] = markdownToAdf(
      "**Blocked by PROJ-12** and OPS-3; not SHA-256, `PROJ-9` or [PROJ-1](https://x.test)\n\n| Key |\n| --- |\n| PROJ-7 |",
      opts,
    ).content;
    const card = (k: string) => ({
      type: "inlineCard",
      attrs: { url: `https://acme.atlassian.net/browse/${k}` },
    });
    expect(p?.content).toEqual([
      { type: "text", text: "Blocked by ", marks: [{ type: "strong" }] },
      card("PROJ-12"),
      { type: "text", text: " and " },
      card("OPS-3"),
      { type: "text", text: "; not SHA-256, " },
      { type: "text", text: "PROJ-9", marks: [{ type: "code" }] },
      { type: "text", text: " or " },
      {
        type: "text",
        text: "PROJ-1",
        marks: [{ type: "link", attrs: { href: "https://x.test" } }],
      },
    ]);
    expect(JSON.stringify(t)).toContain(JSON.stringify(card("PROJ-7")));
  });

  it("leaves keys as text without issueLinks", () => {
    const [p] = convert("See PROJ-12");
    expect(p?.content).toEqual([{ type: "text", text: "See PROJ-12" }]);
  });

  it("keeps only the link mark inside code (ADF forbids code + strong)", () => {
    const [p] = convert("**`x`**");
    expect(p?.content).toEqual([
      { type: "text", text: "x", marks: [{ type: "code" }] },
    ]);
  });

  it("leaves snake_case and escaped characters alone", () => {
    const [p] = convert("my_var_name and \\*not em\\*");
    expect(p?.content).toEqual([
      { type: "text", text: "my_var_name and *not em*" },
    ]);
  });

  it("converts bullet, ordered and nested lists", () => {
    expect(convert("- a\n  - a1\n- b\n\n3. x\n4. y")).toEqual([
      {
        type: "bulletList",
        content: [
          {
            type: "listItem",
            content: [
              { type: "paragraph", content: [{ type: "text", text: "a" }] },
              {
                type: "bulletList",
                content: [
                  {
                    type: "listItem",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "a1" }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "listItem",
            content: [
              { type: "paragraph", content: [{ type: "text", text: "b" }] },
            ],
          },
        ],
      },
      {
        type: "orderedList",
        attrs: { order: 3 },
        content: [
          {
            type: "listItem",
            content: [
              { type: "paragraph", content: [{ type: "text", text: "x" }] },
            ],
          },
          {
            type: "listItem",
            content: [
              { type: "paragraph", content: [{ type: "text", text: "y" }] },
            ],
          },
        ],
      },
    ]);
  });

  it("converts checklist items to a taskList with fresh localIds", () => {
    expect(
      convert("- [ ] Opens on Chrome 116\n- [x] No new `Promise.withResolvers` events"),
    ).toEqual([
      {
        type: "taskList",
        attrs: { localId: "id-3" },
        content: [
          {
            type: "taskItem",
            attrs: { localId: "id-1", state: "TODO" },
            content: [{ type: "text", text: "Opens on Chrome 116" }],
          },
          {
            type: "taskItem",
            attrs: { localId: "id-2", state: "DONE" },
            content: [
              { type: "text", text: "No new " },
              {
                type: "text",
                text: "Promise.withResolvers",
                marks: [{ type: "code" }],
              },
              { type: "text", text: " events" },
            ],
          },
        ],
      },
    ]);
  });

  it("generates distinct UUIDs by default", () => {
    const [list] = markdownToAdf("- [ ] a\n- [ ] b").content;
    const item = list?.content?.[0];
    expect(list?.attrs?.["localId"]).toMatch(/^[0-9a-f-]{36}$/);
    expect(item?.attrs?.["localId"]).not.toBe(list?.attrs?.["localId"]);
  });

  it("refuses nested content under a checklist item rather than dropping it", () => {
    expect(() => convert("- [ ] a\n  - sub")).toThrow(/line 1/);
  });

  it("converts a table with header row, links, code and escaped pipes", () => {
    expect(
      convert(
        "| Field | Value |\n| --- | --- |\n| Sentry | [W-8ED](https://s.test/1) |\n| Release | `app@8.1` |\n| Pipe | a \\| b |",
      ),
    ).toEqual([
      {
        type: "table",
        attrs: { isNumberColumnEnabled: false, layout: "default" },
        content: [
          row("tableHeader", [[t("Field")], [t("Value")]]),
          row("tableCell", [
            [t("Sentry")],
            [
              {
                type: "text",
                text: "W-8ED",
                marks: [{ type: "link", attrs: { href: "https://s.test/1" } }],
              },
            ],
          ]),
          row("tableCell", [
            [t("Release")],
            [{ type: "text", text: "app@8.1", marks: [{ type: "code" }] }],
          ]),
          row("tableCell", [[t("Pipe")], [t("a | b")]]),
        ],
      },
    ]);
  });

  it("refuses a table row wider than its header, naming the row's line", () => {
    expect(() => convert("| a | b |\n|---|---|\n| 1 | 2 | 3 |")).toThrow(
      /^line 3: table row has 3 cells but the header has 2/,
    );
  });

  it("ignores trailing empty cells and pads short rows", () => {
    const [table] = convert("| a | b |\n|---|---|\n| 1 | 2 | |\n| 3 |");
    expect(table?.content?.slice(1)).toEqual([
      row("tableCell", [[t("1")], [t("2")]]),
      {
        type: "tableRow",
        content: [
          { type: "tableCell", attrs: {}, content: [{ type: "paragraph", content: [t("3")] }] },
          { type: "tableCell", attrs: {}, content: [{ type: "paragraph" }] },
        ],
      },
    ]);
  });

  it("converts fenced code, blockquotes and rules", () => {
    expect(convert("```ts\nconst a = 1;\n```\n\n> note\n\n---")).toEqual([
      {
        type: "codeBlock",
        attrs: { language: "ts" },
        content: [{ type: "text", text: "const a = 1;" }],
      },
      {
        type: "blockquote",
        content: [{ type: "paragraph", content: [t("note")] }],
      },
      { type: "rule" },
    ]);
  });

  it.each([
    ["heading", "> ## Title", "heading"],
    ["rule", "> ---", "rule"],
    ["table", "> | a | b |\n> |---|---|\n> | 1 | 2 |", "table"],
    ["checklist", "> - [ ] todo", "checklist"],
    ["nested blockquote", "> > inner", "nested blockquote"],
  ])("refuses a %s inside a blockquote, naming its line", (_, quoted, name) => {
    expect(() => convert(`intro\n\n> lead\n>\n${quoted}`)).toThrow(
      new RegExp(`^line 5: ${name} is not allowed inside a blockquote in ADF`),
    );
  });

  it.each([
    ["a bullet", "> - item\n>   - [ ] todo", 2],
    ["a numbered item", "> 1. item\n>    - [x] done", 2],
    ["two list levels", "> - item\n>   - inner\n>     - [ ] todo", 3],
  ])("refuses a checklist nested under %s inside a blockquote, naming its line", (_, quoted, line) => {
    expect(() => convert(quoted)).toThrow(
      new RegExp(`^line ${line}: checklist is not allowed inside a blockquote in ADF`),
    );
  });

  it("keeps a checklist nested under a bullet outside a blockquote", () => {
    const [, list] = convert("> note\n\n- item\n  - [ ] todo");
    expect(list?.content?.[0]?.content?.map((node) => node.type)).toEqual([
      "paragraph",
      "taskList",
    ]);
  });

  it("keeps paragraphs, lists and code blocks inside a blockquote", () => {
    const [quote] = convert("> lead\n>\n> - a\n>\n> 1. b\n>\n> ```\n> # code\n> ```");
    expect(quote?.type).toBe("blockquote");
    expect(quote?.content?.map((node) => node.type)).toEqual([
      "paragraph",
      "bulletList",
      "orderedList",
      "codeBlock",
    ]);
  });

  it("still converts a heading right after a blockquote", () => {
    expect(convert("> note\n## Next").map((node) => node.type)).toEqual([
      "blockquote",
      "heading",
    ]);
  });

  it("throws on an unclosed code fence with the opening line number", () => {
    expect(() => convert("a\n\n```\nnever closed")).toThrow(/line 3/);
  });

  it("turns a fence nested in a bullet item into a codeBlock with newlines kept", () => {
    const [list, after] = convert(
      "- item\n  ```sh\n  one\n\n    two\n  ```\n- next\n\nafter",
    );
    expect(list).toEqual({
      type: "bulletList",
      content: [
        {
          type: "listItem",
          content: [
            { type: "paragraph", content: [t("item")] },
            {
              type: "codeBlock",
              attrs: { language: "sh" },
              content: [{ type: "text", text: "one\n\n  two" }],
            },
          ],
        },
        { type: "listItem", content: [{ type: "paragraph", content: [t("next")] }] },
      ],
    });
    expect(JSON.stringify(list)).not.toContain("`");
    expect(after).toEqual({ type: "paragraph", content: [t("after")] });
  });

  it("throws on an unclosed fence nested in a list item at the fence line", () => {
    expect(() => convert("- item\n  ```\n  code")).toThrow(/^line 2: unclosed code fence/);
  });

  it("refuses a fence under a checklist item rather than inlining it", () => {
    expect(() => convert("- [ ] a\n  ```\n  x\n  ```")).toThrow(/^line 1/);
  });

  it("converts a tilde fence to a codeBlock, not strike text", () => {
    const blocks = convert("~~~\ncode\n~~~");
    expect(blocks).toEqual([
      { type: "codeBlock", content: [{ type: "text", text: "code" }] },
    ]);
    expect(JSON.stringify(blocks)).not.toContain("strike");
  });

  it("opens a tilde fence nested under a bullet item", () => {
    const [list] = convert("- item\n  ~~~py\n  x = 1\n  ~~~");
    expect(list).toEqual({
      type: "bulletList",
      content: [
        {
          type: "listItem",
          content: [
            { type: "paragraph", content: [t("item")] },
            {
              type: "codeBlock",
              attrs: { language: "py" },
              content: [{ type: "text", text: "x = 1" }],
            },
          ],
        },
      ],
    });
  });

  it.each([
    ["```c#", "c#"],
    ["```.env", ".env"],
    ["```shell script", "shell"],
    ["```  ts  ", "ts"],
    ["~~~ js `weird` info", "js"],
  ])("opens a fence on info string %j with language %j", (opener, language) => {
    const closer = opener.startsWith("~") ? "~~~" : "```";
    expect(convert(`${opener}\nx\n${closer}`)).toEqual([
      {
        type: "codeBlock",
        attrs: { language },
        content: [{ type: "text", text: "x" }],
      },
    ]);
  });

  it("keeps a line with backticks in its info string as inline text", () => {
    expect(convert("```a``` b").map((node) => node.type)).toEqual(["paragraph"]);
  });

  it("closes a longer fence only on the same character with at least its length", () => {
    expect(convert("````\n```\n~~~~\n```js\n`````")).toEqual([
      { type: "codeBlock", content: [{ type: "text", text: "```\n~~~~\n```js" }] },
    ]);
  });

  it("shows a triple-backtick fence inside a four-backtick fence", () => {
    expect(convert("````md\n```\ncode\n```\n````")).toEqual([
      {
        type: "codeBlock",
        attrs: { language: "md" },
        content: [{ type: "text", text: "```\ncode\n```" }],
      },
    ]);
  });

  it("keeps backtick lines inside a tilde fence as body", () => {
    expect(convert("~~~\n```\n~~~")).toEqual([
      { type: "codeBlock", content: [{ type: "text", text: "```" }] },
    ]);
  });

  it("throws at the opener when a long fence never gets a long enough closer", () => {
    expect(() => convert("````\nx\n```")).toThrow(/^line 1: unclosed code fence/);
  });
});

const br = { type: "hardBreak" };

function t(value: string) {
  return { type: "text", text: value };
}

function row(kind: string, cells: readonly (readonly object[])[]) {
  return {
    type: "tableRow",
    content: cells.map((inline) => ({
      type: kind,
      attrs: {},
      content: [{ type: "paragraph", content: inline }],
    })),
  };
}
