---
id: RPT-064
title: test-verify-rewrite timeout leaves the test process running
type: bug
severity: medium
status: triaged
created: 2026-12-28
triaged: 2026-12-28
task-id: TSK-119
---

## Observed

`runCommand` runs the test command with `spawnSync`, `timeout` and `killSignal: "SIGKILL"` (`plugins/code-hygiene/src/core/spawn.ts:26-31`). The signal reaches only the direct child. Test runners start their own children (`node --test` runs each file in a subprocess; `pnpm exec` and `npx` add wrappers), and those survive as orphans.

A rewrite that never finishes therefore keeps running after the CLI has reported the timeout. With the default 3 runs, each timed-out run can leave one more process behind, and those compete with the later runs whose durations the command measures.

## Reproduction

In a scratch directory:

```bash
printf 'import {test} from "node:test";\ntest("a",()=>{});\n' > a.test.mjs
printf 'import {test} from "node:test";\ntest("a",()=>new Promise(r=>setTimeout(r,15000)));\n' > new.txt
node <repo>/plugins/code-hygiene/dist/bin/code-hygiene.js test-verify-rewrite --cwd . --file a.test.mjs --rewritten new.txt --command '["node","--test","{file}"]' --runs 1 --timeout-ms 3000
echo "exit $?"
sleep 3; pgrep -f 'a\.test\.mjs$' | xargs ps -o pid,ppid,etimes -p
```

Output on Linux with Node 25.8.0: the CLI exits 1 after about 3.2 s, and 3 s later the test process is still alive, reparented to PID 1 with 6 s elapsed. `["pnpm","exec","node","--test","{file}"]` and `["npx","node","--test","{file}"]` leave processes behind the same way.

## Expected

When a run times out, the test command and all its descendants are gone before the next run starts or the CLI exits.

Related: TSK-117 (RPT-062) covers the CLI itself being killed; this report covers the CLI's own timeout.
