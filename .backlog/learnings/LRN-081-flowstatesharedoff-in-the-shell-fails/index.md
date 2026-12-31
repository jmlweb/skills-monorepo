---
id: LRN-081
title: FLOWSTATE_SHARED=off in the shell fails six flowstate integration tests
status: active
tags: [flowstate, testing, env]
task: TSK-109
created: 2026-12-31
---

The "shared learnings across backlogs" block in `flowstate.integration.test.ts` inherits
`FLOWSTATE_SHARED` from the shell. With `FLOWSTATE_SHARED=off` exported (as in the unattended
maintainer session), six tests fail on a clean checkout of main. Run
`env -u FLOWSTATE_SHARED pnpm test` before treating those failures as a regression.
