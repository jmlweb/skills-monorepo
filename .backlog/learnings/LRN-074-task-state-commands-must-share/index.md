---
id: LRN-074
title: Task state commands must share BLOCKABLE_BUCKETS, not BUCKETS.task
status: active
tags: [flowstate, cli, backlog]
task: TSK-092
created: 2026-12-04
---

task-block looked up tasks in ["pending","active"] while task-unblock used BUCKETS.task, which includes complete. Because the store saves in place without moving files, any command that rewrites `status` on a task found in `complete` writes an active/pending status into tasks/complete and breaks `pnpm backlog:check`. Commands that set block-related status should look up with BLOCKABLE_BUCKETS from core/store.ts and validate the precondition (here: `blocked-by` present) before mutating, so a no-op call fails without appending a log line.
