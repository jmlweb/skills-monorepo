# Project - Task Index

## Stats

| Status | Count |
|--------|-------|
| Pending | 26 |
| Active | 0 |
| Blocked | 1 |
| Complete | 97 |

## Active Tasks

- TSK-023: atlassian-polish: verify md-to-adf with a real Jira write (P2) [BLOCKED: No Jira access in this environment; real CF-620 write cannot be run here. Resume where Atlassian access exists.]

## Pending Tasks

| ID | Title | Priority | Tags | Created |
|----|-------|----------|------|---------|
| TSK-087 | Fix: md-to-adf accepts a --jira-base without a scheme and writes broken smart links | P4 | atlassian-polish, md-to-adf, validation | 2026-11-13 |
| TSK-088 | Fix: md-to-adf turns a Markdown image into literal text plus a link instead of exiting 2 | P4 | atlassian-polish, md-to-adf | 2026-11-13 |
| TSK-091 | Fix: task-create stores non-ID depends-on values and empty tags | P4 | flowstate, cli, validation | 2026-11-19 |
| TSK-094 | Fix: task-move --to pending writes status pending on a blocked task that keeps blocked-by | P4 |  | 2026-11-22 |
| TSK-096 | Fix: mutation-subsets drops tests named only in killedBy/coveredBy and exits 0 as clean | P4 | code-hygiene, mutation-subsets | 2026-11-25 |
| TSK-100 | Fix: version-sync fails when the repository path contains a space | P4 | scripts | 2026-12-01 |
| TSK-102 | Fix: detect-packages silently drops a package whose package.json is malformed | P4 |  | 2026-12-04 |
| TSK-105 | Fix: md-to-adf bare-URL linker keeps autolink angle brackets and cuts URLs at a closing parenthesis | P4 | atlassian-polish, md-to-adf | 2026-12-10 |
| TSK-106 | Fix: task-create --source and report-move/idea-move --task-id store links to entities that do not exist | P4 | flowstate, cli, validation | 2026-12-10 |
| TSK-108 | Fix: task-update --set depends-on stores non-ID values and self-references | P4 | flowstate, cli, validation | 2026-12-13 |
| TSK-109 | Fix: prune-tests coverage step crashes for node:test projects because the coverage directory is never created | P3 | code-hygiene, prune-tests | 2026-12-16 |
| TSK-110 | Fix: release.yml picks the wrong previous tag for prerelease and older-line releases and publishes empty notes | P4 | ci, release | 2026-12-16 |
| TSK-111 | Fix: session-start hook counts blocked tasks as active or pending | P4 | flowstate, hooks | 2026-12-19 |
| TSK-112 | Fix: learning-create and learning-update store empty tags | P4 | flowstate, cli, validation | 2026-12-19 |
| TSK-113 | Fix: scan-secrets skips content hidden by gitattributes, textconv or diff.relative | P3 | dev-workflow, scan-secrets, security | 2026-12-22 |
| TSK-114 | Fix: dev-workflow, code-hygiene and atlassian-polish CLIs silently ignore unknown flags that carry a value | P3 | dev-workflow, code-hygiene, atlassian-polish, cli, validation | 2026-12-22 |
| TSK-115 | Fix: scan-secrets misses a hardcoded password under a quoted key such as JSON | P3 | dev-workflow, scan-secrets, security | 2026-12-22 |
| TSK-116 | Fix: scan-secrets preview prints other secrets on the same line in clear | P3 | dev-workflow, scan-secrets, security | 2026-12-25 |
| TSK-117 | Fix: test-verify-rewrite leaves the rewritten test on disk when it is killed | P3 | code-hygiene, prune-tests | 2026-12-25 |
| TSK-118 | Fix: read-only zones accept ./ and leading-slash globs that never match | P3 | dev-workflow, read-only-zones | 2026-12-25 |
| TSK-119 | Fix: test-verify-rewrite timeout leaves the test process running | P3 | code-hygiene, prune-tests | 2026-12-28 |
| TSK-120 | Fix: learning-move and learning-update act on the wrong learning for a malformed ID | P3 | flowstate, cli, validation | 2026-12-28 |
| TSK-121 | Fix: a title that starts with [ and ends with ] is read back as a list | P4 | flowstate, frontmatter | 2026-12-28 |
| TSK-122 | Fix: scan-secrets reads an added line that starts with ++ as a file header and skips secrets | P3 | dev-workflow, scan-secrets, security | 2026-12-31 |
| TSK-123 | Fix: an unreadable learning vanishes from search, list and the rebuilt index with exit 0 | P3 | flowstate, cli, error-handling | 2026-12-31 |
| TSK-124 | Fix: flowstate integration tests fail when the developer sets a documented FLOWSTATE_ variable | P4 | flowstate, testing | 2026-12-31 |

## Recently Completed

| ID | Title | Completed |
|----|-------|-----------|
| TSK-107 | Fix: md-to-adf nests headings, rules, tables, checklists and blockquotes inside a blockquote | 2026-12-28 |
| TSK-104 | Fix: lossy-scan treats hardBreak as safe but md-to-adf never emits one | 2026-12-25 |
| TSK-103 | Fix: report-move triaged and idea-move approved succeed without --task-id | 2026-12-22 |
| TSK-101 | Fix: test-verify-rewrite cannot read a Jest summary that lists skipped or todo tests | 2026-12-19 |
| TSK-099 | Fix: scan-secrets skips files whose type changed from symlink to regular file | 2026-12-16 |
| TSK-098 | Fix: detect-scope exits 2 in a repository with no commits yet | 2026-12-13 |
| TSK-097 | Fix: detect-scope suggests a file name as scope for files directly under apps/, packages/ or plugins/ | 2026-12-10 |
| TSK-093 | Fix: backlog:check rejects a blocked task in tasks/pending, which task-block writes by design | 2026-12-07 |
| TSK-092 | Fix: task-unblock rewrites a complete task to status active inside tasks/complete | 2026-12-04 |
| TSK-090 | Fix: task-update --set accepts malformed keys that bypass the status and priority guards | 2026-12-01 |
