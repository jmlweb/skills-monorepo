---
id: LRN-079
title: md-to-adf must carry hard-break markers into parseInline, not resolve them when joining lines
status: active
tags: [atlassian-polish, adf, md-to-adf]
task: TSK-104
created: 2026-12-25
---

Whether a trailing backslash or two trailing spaces is a hard break depends on inline context:
inside a code span it is not a break and the backslash is literal. `joinLines` therefore keeps
the marker plus a newline, and `parseInline` decides. Any inline rule that consumes raw text
(code spans, mention labels, the bare-URL regex) must handle that newline: the URL regex
would otherwise swallow the breaking backslash into the href.
