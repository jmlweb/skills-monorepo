#!/usr/bin/env node
// Project PreToolUse hook for Bash, registered in .claude/settings.json.
//  - denies npm/yarn installs inside this repo: CI runs pnpm with a frozen lockfile;
//  - asks before a release tag push, because that publishes a GitHub Release.
// It guards against habit, not intent: a command built from variables or a script passes.

import { existsSync, realpathSync } from "node:fs";
import { basename, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Read from Claude's own environment, so a command cannot set it for itself. It exists for
// unattended release jobs, where nobody can answer the question.
export const TAG_PUSH_OPT_OUT = "SKILLS_ALLOW_TAG_PUSH";

const NPM_INSTALLS = new Set(["install", "i", "in", "ci", "it", "add", "update", "up", "uninstall", "un", "remove", "rm", "dedupe", "link"]);
const YARN_INSTALLS = new Set(["install", "add", "remove", "up", "upgrade", "link", "import"]);
const HARMLESS_FLAGS = new Set(["-g", "--global", "--location=global", "--dry-run", "--help", "-h", "--version", "-v"]);
// Their value is a separate word, so it must not be read as the subcommand.
const OPTIONS_WITH_VALUE = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--prefix", "-w", "--workspace", "--cwd"]);
// Words that can stand before the program: wrappers and shell keywords.
const PREFIXES = new Set(["rtk", "command", "env", "exec", "time", "timeout", "nice", "nohup", "sudo", "{", "!", "if", "then", "else", "elif", "do", "while", "until"]);
const RELEASE_TAG = /(^|[/:+])plugins\/[^/]+\/v[\d$*]/;
const ALL_TAGS = new Set(["--tags", "--follow-tags", "--mirror"]);

/** Splits a command line into simple commands (lists of unquoted words); "(" and ")" stand alone. */
export function parseCommands(line) {
  const source = line.replace(/<<-?\s*\\?(['"]?)([\w-]+)\1([^\n]*)\n(?:[\s\S]*?\n)?\s*\2(?=\n|$)/g, "$3");
  const commands = [];
  let words = [];
  let word = null;
  let isRedirectTarget = false;
  const endWord = () => {
    if (word === null) return;
    if (!isRedirectTarget) words.push(word);
    isRedirectTarget = false;
    word = null;
  };
  const endCommand = () => {
    endWord();
    if (words.length > 0) commands.push(words);
    words = [];
    isRedirectTarget = false;
  };
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === "'" || ch === '"') {
      word ??= "";
      for (i++; i < source.length && source[i] !== ch; i++) {
        if (ch === '"' && source[i] === "\\") i++;
        word += source[i] ?? "";
      }
    } else if (ch === "\\") {
      i++;
      if (source[i] !== "\n") word = (word ?? "") + (source[i] ?? "");
    } else if (ch === "#" && word === null) {
      while (i + 1 < source.length && source[i + 1] !== "\n") i++;
    } else if (/[;&|()\n]/.test(ch)) {
      endCommand();
      if (ch === "(" || ch === ")") commands.push([ch]);
    } else if (ch === ">" || ch === "<") {
      if (/^\d+$/.test(word ?? "")) word = null;
      endWord();
      while (/[>&|]/.test(source[i + 1] ?? "")) i++;
      isRedirectTarget = true;
    } else if (/\s/.test(ch)) {
      endWord();
    } else {
      word = (word ?? "") + ch;
    }
  }
  endCommand();
  return commands;
}

function stripPrefixes(words) {
  // The digits are the duration or priority that `timeout` and `nice -n` take.
  const isPrefix = (w, i) =>
    PREFIXES.has(w) || /^[A-Za-z_]\w*=/.test(w) || (i > 0 && /^(-\S+|\d+[smhd]?)$/.test(w));
  const start = words.findIndex((w, i) => !isPrefix(w, i));
  return start === -1 ? [] : words.slice(start);
}

/** Skips leading options; returns the subcommand and what follows it. */
function splitSubcommand(args) {
  let i = 0;
  while (i < args.length && args[i].startsWith("-")) i += OPTIONS_WITH_VALUE.has(args[i]) ? 2 : 1;
  return [args[i], args.slice(i + 1)];
}

function isForeignInstall(program, args) {
  if (args.some((a) => HARMLESS_FLAGS.has(a))) return false;
  const [subcommand] = splitSubcommand(args);
  if (program === "npm") return NPM_INSTALLS.has(subcommand);
  // Bare `yarn` installs.
  return program === "yarn" && (subcommand === undefined || YARN_INSTALLS.has(subcommand));
}

function pushesReleaseTag(args) {
  const [subcommand, rest] = splitSubcommand(args);
  if (subcommand !== "push" || rest.some((a) => ["--dry-run", "-n", "--delete", "-d"].includes(a))) return false;
  return rest.some((a) => ALL_TAGS.has(a) || (RELEASE_TAG.test(a) && !a.startsWith(":")));
}

function isInside(root, dir) {
  // realpath: macOS temp dirs alias /var and /private/var.
  const real = (p) => (existsSync(p) ? realpathSync(p) : p);
  const rel = relative(real(root), real(dir));
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

/** Returns { decision, reason } for a command that needs one, or null. */
export function judge({ command, cwd, projectDir, env = {} }) {
  let dir = cwd;
  let ask = null;
  const outerDirs = [];
  for (const words of parseCommands(command)) {
    // A cd inside a subshell ends with it.
    if (words[0] === "(") outerDirs.push(dir);
    if (words[0] === ")" && outerDirs.length > 0) dir = outerDirs.pop();
    const [path, ...args] = stripPrefixes(words);
    if (path === undefined) continue;
    const program = basename(path);
    if (program === "cd" || program === "pushd") {
      // An unresolvable target may be a sandbox, where npm is legitimate: stop judging installs.
      const target = args.find((a) => !a.startsWith("-"));
      dir = dir === null || target === undefined || /[$`~]/.test(target) ? null : resolve(dir, target);
    } else if (dir !== null && isForeignInstall(program, args) && isInside(projectDir, dir)) {
      return {
        decision: "deny",
        reason: `This repo uses pnpm only: ${program} would write a foreign lockfile and CI installs with --frozen-lockfile. Use pnpm instead.`,
      };
    } else if (program === "git" && env[TAG_PUSH_OPT_OUT] !== "1" && pushesReleaseTag(args)) {
      ask = {
        decision: "ask",
        reason: "This pushes a release tag, which publishes a public GitHub Release.",
      };
    }
  }
  return ask;
}

async function main() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const event = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const verdict = judge({
    command: event.tool_input?.command ?? "",
    cwd: event.cwd ?? process.cwd(),
    projectDir: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
    env: process.env,
  });
  if (verdict === null) return;
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: verdict.decision,
        permissionDecisionReason: verdict.reason,
      },
    }),
  );
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
