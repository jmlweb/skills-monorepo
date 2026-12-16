// Spawns the flowstate hook scripts with the stdin payloads Claude Code documents
// (https://code.claude.com/docs/en/hooks) and asserts the JSON they print.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { mkdtemp, mkdir, writeFile, rm, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { installStub } from './gh-stub.mjs'

const pluginDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'plugins', 'flowstate')
const hooksDir = join(pluginDir, 'hooks')
const cli = join(pluginDir, 'dist', 'bin', 'flowstate.js')
// on-bash-failure runs the CLI, which writes the registry and the usage log: keep both out
// of the developer's real config.
const configHome = mkdtempSync(join(tmpdir(), 'flowstate-hooks-xdg-'))
process.on('exit', () => rmSync(configHome, { recursive: true, force: true }))

function runHook(name, payload, { cwd = tmpdir(), env = {} } = {}) {
  const result = spawnSync('bash', [join(hooksDir, name)], {
    cwd,
    input: JSON.stringify(payload),
    encoding: 'utf8',
    env: { ...process.env, XDG_CONFIG_HOME: configHome, ...env, FLOWSTATE_BACKLOG_DIR: env.FLOWSTATE_BACKLOG_DIR ?? '' },
  })
  assert.equal(result.status, 0, `${name} exited ${result.status}: ${result.stderr}`)
  return { stdout: result.stdout, json: result.stdout.trim() === '' ? null : JSON.parse(result.stdout) }
}

const failure = (command, error, extra = {}) => ({
  hook_event_name: 'PostToolUseFailure',
  tool_name: 'Bash',
  tool_input: { command, description: 'Run tests' },
  tool_use_id: 'toolu_01ABC123',
  error,
  is_interrupt: false,
  ...extra,
})

test('on-bash-failure: nudges /flowstate:report when a test command exits non-zero', () => {
  const { json } = runHook('on-bash-failure.sh', failure('npm test', "Exit code 1\nError: Cannot find module 'express'"))
  assert.deepEqual(json, {
    hookSpecificOutput: {
      hookEventName: 'PostToolUseFailure',
      additionalContext: "Tests failed. Consider running /flowstate:report to document this issue if it's unexpected.",
    },
  })
})

test('on-bash-failure: matches every supported runner, case-insensitively', () => {
  for (const command of ['pnpm vitest run', 'JEST --ci', 'pytest -x', 'cargo test', 'go test ./...', 'pnpm test']) {
    const { json } = runHook('on-bash-failure.sh', failure(command, 'Exit code 2\n1 failed'))
    assert.equal(json?.hookSpecificOutput?.hookEventName, 'PostToolUseFailure', command)
  }
})

test('on-bash-failure: stays silent on a successful PostToolUse payload', () => {
  const { stdout } = runHook('on-bash-failure.sh', {
    hook_event_name: 'PostToolUse',
    tool_name: 'Bash',
    tool_input: { command: 'pnpm test' },
    tool_response: { stdout: 'all green', stderr: '', interrupted: false },
  })
  assert.equal(stdout, '')
})

test('on-bash-failure: stays silent when the failed command is not a test runner', () => {
  const { stdout } = runHook('on-bash-failure.sh', failure('ls /missing', 'Exit code 1\nls: /missing: No such file'))
  assert.equal(stdout, '')
})

test('on-bash-failure: stays silent on an interrupt or a bare error without an exit-code line', () => {
  assert.equal(runHook('on-bash-failure.sh', failure('pnpm test', 'Exit code 1\naborted', { is_interrupt: true })).stdout, '')
  assert.equal(runHook('on-bash-failure.sh', failure('pnpm test', 'spawn /bin/zsh ENOENT')).stdout, '')
})

test('on-bash-failure: stays silent for tools other than Bash', () => {
  const { stdout } = runHook('on-bash-failure.sh', failure('pnpm test', 'Exit code 1', { tool_name: 'Edit' }))
  assert.equal(stdout, '')
})

// A backlog built by the real CLI, so the hook reads what a user's project would hold.
async function withLearning(fn) {
  const dir = await mkdtemp(join(tmpdir(), 'flowstate-hooks-lrn-'))
  const run = (...args) =>
    execFileSync('node', [cli, ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, XDG_CONFIG_HOME: configHome, FLOWSTATE_BACKLOG_DIR: '' } })
  try {
    run('setup', '--project-name', 'Hooks')
    run('learning-create', '--title', 'pnpm build via turbo can fail with Exec format error', '--tags', 'build,turbo', '--body', 'turbo cannot spawn the child process: run ./node_modules/.bin/turbo directly')
    await fn(dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

const turboFailure = 'Exit code 1\n x unable to spawn child process: Exec format error (os error 8)\n turbo run failed'

test('on-bash-failure: names the learning a failed command matches, for any command', async () => {
  await withLearning(async (dir) => {
    const { json } = runHook('on-bash-failure.sh', failure('pnpm build', turboFailure, { cwd: dir }))
    const learning = join(await realpath(dir), '.backlog', 'learnings', 'LRN-001-pnpm-build-via-turbo-can', 'index.md')
    assert.deepEqual(json, {
      hookSpecificOutput: {
        hookEventName: 'PostToolUseFailure',
        additionalContext: `This failure matches a learning already recorded in this project's backlog: LRN-001: pnpm build via turbo can fail with Exec format error. Its fix is written up in ${learning}.`,
      },
    })
  })
})

test('on-bash-failure: keeps a title with a tab and quotes whole', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'flowstate-hooks-tab-'))
  const title = 'turbo exec\tformat "error" on spawn'
  try {
    for (const args of [['setup', '--project-name', 'Hooks'], ['learning-create', '--title', title, '--tags', 'build,turbo', '--body', 'turbo cannot spawn the child process']]) {
      execFileSync('node', [cli, ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, XDG_CONFIG_HOME: configHome, FLOWSTATE_BACKLOG_DIR: '' } })
    }
    const { json } = runHook('on-bash-failure.sh', failure('pnpm build', turboFailure, { cwd: dir }))
    assert.match(json.hookSpecificOutput.additionalContext, /LRN-001: turbo exec\tformat "error" on spawn\. Its fix is written up in \/.*index\.md\.$/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('on-bash-failure: does not look up a learning when the error is only an exit code', async () => {
  await withLearning(async (dir) => {
    assert.equal(runHook('on-bash-failure.sh', failure('pnpm turbo build exec format error spawn child process', 'Exit code 1', { cwd: dir })).stdout, '')
  })
})

test('on-bash-failure: exits 0 silently on a payload that is not JSON', () => {
  const result = spawnSync('bash', [join(hooksDir, 'on-bash-failure.sh')], { input: 'garbage', encoding: 'utf8' })
  assert.equal(result.status, 0)
  assert.equal(result.stdout, '')
})

test('on-bash-failure: with a backlog but no matching learning, falls back to the test-runner rule', async () => {
  await withLearning(async (dir) => {
    assert.equal(runHook('on-bash-failure.sh', failure('ls /missing', 'Exit code 1\nls: /missing: No such file or directory', { cwd: dir })).stdout, '')
    const { json } = runHook('on-bash-failure.sh', failure('pnpm test', 'Exit code 1\n1 failed', { cwd: dir }))
    assert.match(json.hookSpecificOutput.additionalContext, /^Tests failed\./)
  })
})

test('on-bash-failure: stays silent when node is not on PATH', async (t) => {
  const jqDir = dirname(execFileSync('which', ['jq'], { encoding: 'utf8' }).trim())
  const PATH = `${jqDir}:/usr/bin:/bin`
  // Some machines install node beside jq or in /usr/bin; the case cannot be staged there.
  if (spawnSync('node', ['-v'], { env: { PATH } }).status === 0) return t.skip('node is on the minimal PATH')
  await withLearning(async (dir) => {
    const { stdout } = runHook('on-bash-failure.sh', failure('pnpm build', turboFailure, { cwd: dir }), { env: { PATH } })
    assert.equal(stdout, '')
  })
})

const sessionStart = { hook_event_name: 'SessionStart', source: 'startup' }

test('session-start: states the backlog counts and the two habits when a backlog exists', async () => {
  await withBacklog({ 'TSK-001': 'Ship the thing' }, async (dir) => {
    await mkdir(join(dir, '.backlog', 'tasks', 'pending'), { recursive: true })
    await writeFile(join(dir, '.backlog', 'tasks', 'pending', 'TSK-002.md'), '---\nid: TSK-002\n---\n')
    await writeFile(join(dir, '.backlog', 'tasks', 'pending', 'TSK-003.md'), '---\nid: TSK-003\n---\n')
    for (const [id, status] of [['LRN-001-x', 'active'], ['LRN-002-y', 'archived'], ['LRN-003-z', 'superseded']]) {
      await mkdir(join(dir, '.backlog', 'learnings', id), { recursive: true })
      await writeFile(join(dir, '.backlog', 'learnings', id, 'index.md'), `---\nid: ${id.slice(0, 7)}\nstatus: ${status}\n---\n`)
    }
    await writeFile(join(dir, '.backlog', 'learnings', 'index.md'), '# index\n')
    const sub = join(dir, 'src', 'deep')
    await mkdir(sub, { recursive: true })
    const { json } = runHook('session-start.sh', sessionStart, { cwd: sub })
    assert.equal(json.hookSpecificOutput.hookEventName, 'SessionStart')
    assert.match(
      json.hookSpecificOutput.additionalContext,
      /^This project has a flowstate backlog at .*\/\.backlog: 1 active and 2 pending tasks, 0 reports awaiting triage, 1 active learnings\. .*flowstate:add-learning/,
    )
  })
})

test('session-start: stays silent without a backlog, and skips counts in GitHub mode', async () => {
  const bare = await mkdtemp(join(tmpdir(), 'flowstate-hooks-bare-'))
  try {
    assert.equal(runHook('session-start.sh', sessionStart, { cwd: bare }).stdout, '')
    const { json } = runHook('session-start.sh', sessionStart, { cwd: bare, env: { FLOWSTATE_BACKEND: 'GitHub' } })
    assert.match(json.hookSpecificOutput.additionalContext, /^This project keeps a flowstate backlog in GitHub Issues/)
  } finally {
    await rm(bare, { recursive: true, force: true })
  }
})

async function withBacklog(tasks, fn) {
  const dir = await mkdtemp(join(tmpdir(), 'flowstate-hooks-'))
  try {
    const active = join(dir, '.backlog', 'tasks', 'active')
    await mkdir(active, { recursive: true })
    for (const [id, title] of Object.entries(tasks)) {
      await writeFile(join(active, `${id}.md`), `---\nid: ${id}\ntitle: ${title}\nstatus: active\n---\n\n# ${title}\n`)
    }
    await fn(dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

const commit = (command) => ({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command }, tool_use_id: 'toolu_01ABC123' })

test('pre-commit-reminder: lists active tasks inside hookSpecificOutput before git commit', async () => {
  await withBacklog({ 'TSK-001': 'Ship the thing' }, async (dir) => {
    const { json } = runHook('pre-commit-reminder.sh', commit('git commit -m "wip"'), { cwd: dir })
    assert.deepEqual(json, {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        additionalContext:
          'Before committing — active tasks in backlog:\n  - TSK-001: Ship the thing\nConsider if this commit completes any of them (/flowstate:complete-task).',
      },
    })
  })
})

test('pre-commit-reminder: prints valid JSON when a title holds a double quote and a backslash', async () => {
  await withBacklog({ 'TSK-002': 'Handle "draft" PRs on C:\\repo' }, async (dir) => {
    const { json } = runHook('pre-commit-reminder.sh', commit('git commit -am "fix"'), { cwd: dir })
    assert.match(json.hookSpecificOutput.additionalContext, /  - TSK-002: Handle "draft" PRs on C:\\repo\n/)
  })
})

// GitHub mode: the hook asks the CLI, which asks a stub gh on PATH (scripts/gh-stub.mjs).
async function withGithubBacklog(issues, fn, { auth = true } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'flowstate-hooks-gh-'))
  try {
    await mkdir(join(dir, '.backlog', 'learnings'), { recursive: true })
    const bin = join(dir, 'bin')
    await mkdir(bin)
    installStub(bin)
    const statePath = join(dir, 'state.json')
    await writeFile(statePath, JSON.stringify({ repo: 'acme/widgets', auth, nextNumber: issues.length + 1, labels: ['flowstate:task', 'status:active'], issues }))
    await fn(dir, {
      PATH: `${bin}:${process.env.PATH}`,
      GH_STUB_STATE: statePath,
      FLOWSTATE_BACKEND: 'github',
      FLOWSTATE_GITHUB_REPO: 'acme/widgets',
      FLOWSTATE_SHARED: 'off',
    })
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

const ghIssue = (number, title, labels) => ({ number, title, body: '```flowstate\ncreated: 2026-11-07\n```\n', labels, state: 'OPEN' })

test('pre-commit-reminder: in GitHub mode lists the active task issues through the CLI', async () => {
  const issues = [ghIssue(1, 'Pending one', ['flowstate:task']), ghIssue(2, 'Ship "it"', ['flowstate:task', 'status:active'])]
  await withGithubBacklog(issues, async (dir, env) => {
    const { json } = runHook('pre-commit-reminder.sh', commit('git commit -m "wip"'), { cwd: dir, env })
    assert.deepEqual(json, {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        additionalContext:
          'Before committing — active tasks in backlog:\n  - TSK-002: Ship "it"\nConsider if this commit completes any of them (/flowstate:complete-task).',
      },
    })
  })
})

test('pre-commit-reminder: in GitHub mode stays silent when no task is active, when gh fails, and when gh is missing', async () => {
  await withGithubBacklog([ghIssue(1, 'Pending', ['flowstate:task'])], async (dir, env) => {
    assert.equal(runHook('pre-commit-reminder.sh', commit('git commit'), { cwd: dir, env }).stdout, '')
  })
  await withGithubBacklog([ghIssue(1, 'Active', ['flowstate:task', 'status:active'])], async (dir, env) => {
    assert.equal(runHook('pre-commit-reminder.sh', commit('git commit'), { cwd: dir, env }).stdout, '')
  }, { auth: false })
  await withGithubBacklog([ghIssue(1, 'Active', ['flowstate:task', 'status:active'])], async (dir, env) => {
    const noGh = await mkdtemp(join(tmpdir(), 'flowstate-hooks-nogh-'))
    try {
      assert.equal(runHook('pre-commit-reminder.sh', commit('git commit'), { cwd: dir, env: { ...env, PATH: `${noGh}:${dirname(process.execPath)}:/usr/bin:/bin` } }).stdout, '')
    } finally {
      await rm(noGh, { recursive: true, force: true })
    }
  })
})

test('pre-commit-reminder: stays silent for non-commit commands and when no task is active', async () => {
  await withBacklog({ 'TSK-003': 'Anything' }, async (dir) => {
    assert.equal(runHook('pre-commit-reminder.sh', commit('git status'), { cwd: dir }).stdout, '')
  })
  await withBacklog({}, async (dir) => {
    assert.equal(runHook('pre-commit-reminder.sh', commit('git commit'), { cwd: dir }).stdout, '')
  })
})
