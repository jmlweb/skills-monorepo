import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { judge, TAG_PUSH_OPT_OUT } from "./bash-guard-hook.mjs";

const projectDir = fileURLToPath(new URL("..", import.meta.url));
const decide = (command, extra = {}) =>
  judge({ command, cwd: projectDir, projectDir, ...extra })?.decision ?? null;

function expectAll(decision, commands) {
  for (const command of commands) assert.equal(decide(command), decision, command);
}

test("denies npm and yarn installs inside the repo", () => {
  expectAll("deny", [
    "npm install",
    "npm i left-pad",
    "npm ci",
    "npm --silent install",
    "yarn",
    "yarn add x",
    "CI=1 npm install",
    "cd plugins/flowstate && npm install",
    "git status; rtk npm install",
    "pnpm build || npm install",
    "npm --prefix plugins/flowstate install",
    "npm -w foo install",
    "timeout 60 npm install",
    "nice -n 5 npm ci",
    "{ npm install; }",
    "if true; then npm install; fi",
    "! npm i",
    "(cd /tmp && ls); npm install",
    "npm install>log",
    "npm 2>&1 install",
    "npm install 2>&1 | tail -3",
  ]);
});

test("allows npm uses that write no lockfile here", () => {
  expectAll(null, [
    "npm version patch",
    "npm view turbo",
    "npm install -g vhs",
    "yarn --version",
    "yarn test",
    "yarn config get registry",
    "npm test",
    "npm ci --dry-run",
    `pushd ${tmpdir()} && npm install`,
    "echo x > npm install",
    "pnpm install",
    "npx --yes oxlint",
    `cd ${tmpdir()} && npm install`,
    'cd "$SANDBOX" && npm install',
  ]);
  assert.equal(decide("npm install", { cwd: tmpdir() }), null);
});

test("ignores the words inside quotes, comments and heredocs", () => {
  expectAll(null, [
    'git commit -m "docs: never run npm install"',
    "grep -rn 'npm install' docs",
    "echo hi # npm install",
    "cat > notes.md <<'EOF'\nnpm install\ngit push --tags\nEOF",
    'git commit -m "a; git push --tags"',
    "cat <<'END-OF'\nnpm install\nEND-OF",
    "cat <<\\EOF\nnpm install\nEOF",
  ]);
});

test("still judges a command that follows a heredoc", () => {
  assert.equal(decide("cat > a <<'EOF'\ntext\nEOF\nnpm install"), "deny");
});

test("asks before a release tag push", () => {
  expectAll("ask", [
    "git push origin plugins/flowstate/v2.21.0",
    'git push origin "plugins/$NAME/v$VERSION"',
    "git push origin refs/tags/plugins/flowstate/v2.21.0",
    "git push && git push origin plugins/flowstate/v2.21.0",
    "git push --tags",
    "git push --follow-tags",
    "git -C . push origin plugins/x/v1.0.0",
    "rtk git push --tags",
    "/usr/bin/git push origin plugins/x/v1.0.0",
    "if true; then git push --tags; fi",
    "git push origin 'plugins/*/v*'",
  ]);
});

test("does not ask for branch pushes or local tags", () => {
  expectAll(null, ["git push", "git push -u origin feat/plugins", "git tag plugins/x/v1.0.0", "git push origin feat/plugins/x/vitest", "git push --dry-run --tags", "git push origin :plugins/x/v1.0.0", "git stash push -- plugins/x/vitest.config.ts"]);
});

test("a denied install wins over a tag push in the same command", () => {
  assert.equal(decide("git push --tags && npm install"), "deny");
});

test("the opt-out counts only in the hook's own environment", () => {
  assert.equal(decide("git push --tags", { env: { [TAG_PUSH_OPT_OUT]: "1" } }), null);
  assert.equal(decide(`${TAG_PUSH_OPT_OUT}=1 git push --tags`), "ask");
});

test("the hook prints the documented PreToolUse decision, and nothing for other commands", () => {
  const run = (command) =>
    spawnSync("node", [fileURLToPath(new URL("./bash-guard-hook.mjs", import.meta.url))], {
      input: JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Bash", cwd: projectDir, tool_input: { command } }),
      encoding: "utf8",
      env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir },
    });
  const denied = run("npm install");
  assert.equal(denied.status, 0, denied.stderr);
  const { hookSpecificOutput } = JSON.parse(denied.stdout);
  assert.equal(hookSpecificOutput.hookEventName, "PreToolUse");
  assert.equal(hookSpecificOutput.permissionDecision, "deny");
  assert.equal(run("git status").stdout, "");
});
