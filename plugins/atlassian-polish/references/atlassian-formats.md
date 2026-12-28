# Atlassian Content Formats

What each format is, when to write it, and how it breaks. Read before choosing a write path.

## Decision table

| Target | Content needs | Write with | Format |
|--------|---------------|------------|--------|
| Jira issue | headings, lists, tables, code, links | MCP edit tool | Markdown → ADF (tool converts) |
| Jira issue | inline image of an attachment | REST v2, after consent | Jira wiki markup |
| Confluence page | no macros in the page | MCP update tool | Markdown (or ADF) |
| Confluence page | panels, TOC, status, images, any `ac:` macro | MCP update tool if it accepts storage, else REST after consent | Storage format |

Rule: never round-trip a page through a format that drops features it already uses. If the only
available write path would lose a macro, image or mention, stop and report it.

If the tool set exposes a format guide (e.g. `getContentFormatGuide`), call it once before the
first write: it states exactly what that MCP server accepts.

---

## 1. Jira ADF (Atlassian Document Format)

JSON tree (`doc` → `paragraph`, `heading`, `bulletList`, `table`, `codeBlock`, `panel`…).
This is what Jira Cloud stores and what REST v3 returns.

- **Use:** default for Jira. MCP tools usually accept Markdown and convert it to ADF.
- **Conversion handles:** headings, bullet/numbered lists, tables, fenced code, inline code,
  links, bold/italic, strikethrough.
- **Conversion fails at:**
  - Inline images: Markdown `![](file.png)` does not become an ADF `mediaSingle`. Needs wiki
    markup via REST v2 (section 2) or the Jira UI.
  - Checklists: Markdown `- [ ] x` becomes a bullet with literal `\[ \]` text, not a Jira
    checkbox. Use the ADF checklist recipe below.
  - Panels: Markdown has no panel syntax. Use a blockquote or a bold lead line instead.
  - Mentions: `@name` stays plain text. Use `[@Name](mention:<accountId>)` and the
    `md-to-adf` path (below); without a verified account ID keep the plain display name.
  - Nested tables and cell-level lists: flattened or dropped. Keep cells to one line.
- **Reading:** the Jira MCP returns Markdown even when ADF is requested; see
  `lossy-content.md` for what is lost and how to back up. Back up whatever arrives, verbatim.

### ADF checklist (real Jira checkboxes)

`editJiraIssue` with `contentFormat: "adf"` and `fields.description` as an ADF object stores
real checkboxes (verified on Cloud; no REST token needed). The whole description must be sent as
ADF, so convert the full body, not just the list. Never hand-build the JSON: pipe the final
Markdown through the bundled converter and pass its output as `fields.description`:

```bash
node "${CLAUDE_PLUGIN_ROOT}/dist/bin/atlassian-polish.js" md-to-adf <<'MD'
## Acceptance criteria
- [ ] Opening a PDF works on Chrome 116
MD
```

It converts headings, paragraphs, bullet/numbered lists (nesting ≤ 2 levels), tables, fenced
code (also indented under a bullet or numbered item, as a `codeBlock` inside the `listItem`),
blockquotes, rules, inline code/bold/italic/strike, links, bare URLs and mentions
(`[@Name](mention:<accountId>)` → ADF `mention` node; mentioned people get notified).
A line ending in a backslash or two spaces breaks inside its paragraph, list item or quote (ADF
`hardBreak`), so keep one of them when a stored line break matters; a plain newline is a space.
Fences follow CommonMark: three or more backticks or tildes open one (a backtick fence's info
string can't contain a backtick); the closer uses the same character and is at least as long,
so a ```` ```` ```` fence can show ```` ``` ```` lines. The first word of the info string is the
`language` (```` ```shell script ```` → `shell`).
ADF does not auto-link bare issue keys: always pass `--jira-base <site URL> --projects
<PREFIX,…>` so keys of those projects become `inlineCard` smart links (code spans and
existing links are left alone). Exit 2 with a
`line N:` message on input it can't convert (unclosed fence, content nested under a checklist
item, a table row with more cells than the header, a block ADF forbids in a blockquote); fix the
Markdown, don't drop the content.
A blockquote holds only paragraphs, bullet/numbered lists and fenced code: a quoted heading,
rule, table, checklist (at any list depth) or nested quote is an exit-2 error, so move it out of
the quote (or turn a quoted heading into a bold line).
Node shape it emits, for reference:

```json
{"type":"taskList","attrs":{"localId":"<uuid>"},"content":[
  {"type":"taskItem","attrs":{"localId":"<uuid>","state":"TODO"},
   "content":[{"type":"text","text":"Criterion"}]}]}
```

- `- [ ]` → `state: "TODO"`, `- [x]` → `"DONE"`. Every `localId` is a fresh UUID.
- `taskItem` holds inline nodes directly (text, code-marked text), not a `paragraph`.
- Links: `[text](url)` and `[text](url "title")` become a `link` mark (the title is dropped);
  the URL may hold balanced parentheses, as in `/wiki/Foo_(bar)`.
- Tables: `tableHeader`/`tableCell` each wrap a `paragraph`. Links are a `link` mark. `code`
  never combines with bold/italic; the converter drops the other marks there. The header sets
  the column count: a shorter body row is padded with empty cells, a row with extra non-empty
  cells (usually an unescaped `|`) is an exit-2 error naming the line; trailing empty cells
  are ignored.
- Check: the tool's returned Markdown shows `- [ ] …` unescaped. `\[ \]` means it was stored as
  literal text. Confluence uses `<ac:task-list>` (section 3); not affected.

## 2. Jira wiki markup (REST API v2)

Legacy text syntax. `PUT /rest/api/2/issue/{key}` with `{"fields":{"description":"…"}}`
accepts it and Jira converts it to ADF on save.

- **Use:** only when an attachment must be embedded inline:
  `!diagram.png|width=1200,alt=<what it shows>!` (alt text: screen readers and broken-image
  fallback). Upload the attachment first (section 4). First embed only: to swap an image
  already embedded, follow "Replacing an image" in section 4. Wiki markup re-sent over an
  existing image keeps the old media ID.
- **Rewriting a page that already has an image** with wiki markup has the same problem. After
  the write, re-check the media ID (section 6); if it changed or broke, apply replace steps 3–4.
- **Syntax:** `h2. Title`, `* item`, `# item`, `||head||head||`, `|cell|cell|`,
  `{{monospace}}`, `[text|https://url]`, `{code:java}…{code}`, `{noformat}…{noformat}`,
  `{panel:title=Note}…{panel}`, `{info}…{info}`.

### Pitfalls (each one silently corrupts output)

| Input | Becomes | Fix |
|-------|---------|-----|
| `{ "a": 1 }` in prose | broken macro, text vanishes | wrap in `{noformat}`/`{code}`, or rephrase |
| `my_var_name`, `a*b*c`, `x^2^`, `+tag+`, `-flag-`, `~sub~` | italics, bold, superscript, underline, strike, subscript | put identifiers in `{{monospace}}` |
| `\|` inside a table cell | extra column, table breaks | rephrase ("or"), or escape as `\|` |
| `[` in prose | link parser starts | escape `\[` or rephrase |
| `!wow!` (paired `!`) | image tag | escape `\!` or rephrase |
| line starting with `-`, `*` or `#` | list item | only where a list is intended |
| `--` / `---` | en dash / em dash | `{{--flag}}` for CLI flags |

- Escaping with `\` works for most single characters, but inside `{{…}}` some still parse.
  Rephrasing is safer than escaping.
- Curly braces inside `{code}` blocks are safe. Everywhere else they are not.

## 3. Confluence: storage format vs ADF

Two editors, two stores:

- **Legacy/storage pages:** XHTML with `ac:` (macros) and `ri:` (resource identifiers).
  `GET /wiki/rest/api/content/{id}?expand=body.storage,version`.
- **New editor pages:** ADF, like Jira. Some MCP tools still read and write them as storage
  or Markdown and convert.

Storage snippets:

```xml
<ac:structured-macro ac:name="info"><ac:rich-text-body><p>…</p></ac:rich-text-body></ac:structured-macro>
<ac:structured-macro ac:name="toc"/>
<ac:image ac:width="1200" ac:alt="what it shows"><ri:attachment ri:filename="diagram.png"/></ac:image>
<ac:link><ri:page ri:content-title="Other page"/></ac:link>
<ac:task-list><ac:task><ac:task-status>incomplete</ac:task-status><ac:task-body>…</ac:task-body></ac:task></ac:task-list>
```

Panel macro names: `info`, `note`, `warning`, `tip`.

- **Update rule:** body must be sent with `version.number` = current + 1, and the current
  title. A stale number returns 409: re-fetch and retry once, never force.
- **Images:** upload the attachment first, then reference it with
  `<ac:image ac:width="1200" ac:alt="…"><ri:attachment ri:filename="…"/></ac:image>`.
- **Fails at:** Markdown conversion drops unknown macros (Jira issue macro, page properties,
  excerpts, includes). If the page has any, write storage, or leave those sections untouched.
- XHTML must be well-formed: close every tag, escape `&` as `&amp;`, `<` as `&lt;`.

## 4. Attachments

- **Jira:** Atlassian MCP tools usually cannot upload. Fallback, only after the user consents
  to REST with their stored API token:

  ```bash
  curl -sS -u "$ATLASSIAN_EMAIL:$ATLASSIAN_API_TOKEN" \
    -H "X-Atlassian-Token: no-check" \
    -F "file=@diagram.png" \
    "https://<site>.atlassian.net/rest/api/3/issue/<KEY>/attachments"
  ```

  Data Center: replace `-u …` with `-H "Authorization: Bearer $ATLASSIAN_API_TOKEN"` (PAT) and
  use `/rest/api/2/issue/<KEY>/attachments`.
  Without `X-Atlassian-Token: no-check` the request fails XSRF checks (403).
- **Confluence:** some MCP servers have an upload tool (e.g. `confluence_upload_attachment`).
  Otherwise `POST /wiki/rest/api/content/{id}/child/attachment` with the same header.
- **Replacing an image (Jira)** — exact order, never delete first:
  1. Upload the new PNG (above).
  2. `GET /rest/api/3/attachment/content/{attachmentId}` with `curl -sS -D - -o /dev/null`
     (no `-L`): the `Location` header contains `/file/<mediaId>/binary`. Don't follow it.
  3. `GET /rest/api/3/issue/{key}?fields=description` (ADF) into `issue.json`. Get the old
     media ID the same way as step 2 (old attachment ID), so only that `media` node changes
     when the issue has several images. Pixel size: `sips -g pixelWidth -g pixelHeight
     out.png` (macOS); elsewhere the SVG `width`/`height` × 2 (the 2× render). Then:

     ```bash
     jq --arg old "$OLD_MEDIA_ID" --arg id "$MEDIA_ID" --argjson w W --argjson h H \
       '{fields:{description:(.fields.description | walk(if type=="object"
         and .type=="media" and .attrs.id==$old then .attrs.id=$id
         | .attrs.width=$w | .attrs.height=$h else . end))}}' issue.json > body.json
     ```

     `PUT /rest/api/3/issue/{key}` with `-H "Content-Type: application/json" -d @body.json`.
  4. Re-fetch; confirm the `media` node holds the new ID.
  5. Only then `DELETE /rest/api/3/attachment/{oldId}`.

  Why: re-sending wiki markup makes Jira keep the old media ID, so deleting the old
  attachment leaves a broken image.
- **Replacing an image (Data Center):** descriptions are wiki text, resolved by filename, so
  there is no media-ID indirection and deleting first is safe. `DELETE
  /rest/api/2/attachment/{oldId}`, then upload the new PNG with the same filename to
  `/rest/api/2/issue/{key}/attachments` (Bearer PAT, `X-Atlassian-Token: no-check`). Leave
  `!name.png|…!` unchanged. New filename → update the markup with `PUT /rest/api/2/issue/{key}`.
- **Replacing an image (Confluence):** upload a new version of the same attachment,
  `POST /wiki/rest/api/content/{id}/child/attachment/{attachmentId}/data`, instead of a new
  file. `ri:attachment ri:filename` keeps resolving and the page body needs no edit.
- Never print or log the token. Read it from an env var the user already has set; if none
  exists, point them to `/atlassian-polish:atlassian-setup` — never ask them to paste it into chat.

## 5. Rendering limits

| Element | Limit | Rule |
|---------|-------|------|
| Code block / ASCII diagram | scrolls horizontally past ~75 chars | keep lines ≤ 70 chars |
| Mermaid / PlantUML | not rendered without a marketplace app | don't use; render to PNG |
| Tables | wide tables wrap badly on narrow screens | ≤ 5 columns, short cells |
| Headings | Jira shows h1 huge | start at h2 in Jira |
| Emoji | render everywhere, but noise fast | ≤ 3 per page, signals only (see below) |
| Status lozenges / ticket keys | Markdown writes auto-link bare keys; ADF writes need `md-to-adf --projects` | write `PROJ-123` bare |

### Making it engaging without noise

Use this to answer "Markdown? Emojis?" from the user.

- **Allowed:** blockquote callouts (TL;DR, blocker), `- [ ]` checkbox acceptance criteria
  (via `md-to-adf`), risk/dependency tables, one ⚠️ for a blocker.
- **Discouraged:** decorative emoji (🎯 📋 ✨ 🚀). Screen readers read each one aloud and they
  pollute Jira search. Headings carry the category already.
- **People:** real @mentions via `md-to-adf` when the account ID is verified; one person
  per bullet when there are ≥ 3.
- **Not available via Markdown:** panels (use a blockquote), status lozenges (write the
  status as text; bare ticket keys get live status anyway), expand/collapse sections (keep
  the section short instead).

### Diagrams

Rules (SVG hygiene, layout, 2× render, self-check, keeping the SVG source, done-only badge)
live in `${CLAUDE_PLUGIN_ROOT}/references/diagrams.md`. Mermaid/PlantUML never; render to PNG.

## 6. Leftover-markup scan (verify step)

After writing, re-fetch and search the stored text for markup that should have been converted:

| Pattern | Means |
|---------|-------|
| `{{` or `}}` | wiki monospace sent through a Markdown path |
| `h1.` … `h6.` at line start | wiki heading sent through Markdown |
| `\|\|` | wiki table header unconverted |
| `[text\|http` | wiki link unconverted |
| literal `**` or `__` | Markdown bold not converted (or double-escaped) |
| `&lt;ac:` / `&lt;ri:` | storage XML escaped into text |
| `\_` `\*` visible | escapes rendered literally |

Any hit: fix the source, rewrite once, re-verify. Report what remains.

### Image check

Run after every write that touches a page with an image.

- **Jira:** fetch the description as ADF. Every `media` node `attrs.id` must match the media
  ID of an attachment currently on the issue (get each ID from the `Location` redirect of
  `/rest/api/3/attachment/content/{id}`, as in section 4).
- **Jira Data Center:** every `!filename…!` in the wiki text must match the filename of an
  attachment on the issue.
- **Confluence:** every `ri:attachment ri:filename` in the body must exist in the page's
  attachment list.
- A broken or missing image is a failure: report it under "Not done" with the fix (section 4
  replace steps 3–4).

### Link check

The issue links written or described must match what the issue actually has: no "blocks" left
next to a "relates to" for the same pair. Link changes the tools can't make stay in the report
as manual steps.
