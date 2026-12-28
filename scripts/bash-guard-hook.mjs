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

const NPM_INSTALLS = new Set(["install", "i", "ci", "add", "update", "up", "uninstall", "remove", "rm"]);
const YARN_READS = new Set(["--version", "-v", "--help", "-h", "info", "why"]);
const GIT_OPTIONS_WITH_VALUE = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace"]);
const PREFIXES = new Set(["rtk", "command", "env", "exec", "time", "nohup", "sudo"]);
const RELEASE_TAG = /(^|[/:+])plugins\/[^/]+\/v/;
const ALL_TAGS = new Set(["--tags", "--follow-tags", "--mirror"]);

/** Splits a command line into simple commands, each a list of unquoted words. */
export function parseCommands(line) {
  const source = line.replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, "$3");
  const commands = [];
  let words = [];
  let word = null;
  const endWord = () => {
    if (word !== null) words.push(word);
    word = null;
  };
  const endCommand = () => {
    endWord();
    if (words.length > 0) commands.push(words);
    words = [];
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
  const start = words.findIndex((w) => !PREFIXES.has(w) && !/^[A-Za-z_]\w*=/.test(w));
  return start === -1 ? [] : words.slice(start);
}

function gitPushArgs(args) {
  let i = 0;
  while (i < args.length && args[i].startsWith("-")) i += GIT_OPTIONS_WITH_VALUE.has(args[i]) ? 2 : 1;
  return args[i] === "push" ? args.slice(i + 1) : null;
}

function isForeignInstall(program, args) {
  if (args.includes("-g") || args.includes("--global")) return false;
  if (program === "npm") return NPM_INSTALLS.has(args.find((a) => !a.startsWith("-")));
  return program === "yarn" && !YARN_READS.has(args[0]);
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
  for (const words of parseCommands(command)) {
    const [path, ...args] = stripPrefixes(words);
    if (path === undefined) continue;
    const program = basename(path);
    if (program === "cd") {
      // An unresolvable target may be a sandbox, where npm is legitimate: stop judging installs.
      const target = args.find((a) => !a.startsWith("-"));
      dir = dir === null || target === undefined || /[$`~]/.test(target) ? null : resolve(dir, target);
    } else if (dir !== null && isForeignInstall(program, args) && isInside(projectDir, dir)) {
      return {
        decision: "deny",
        reason: `This repo uses pnpm only: ${program} would write a foreign lockfile and CI installs with --frozen-lockfile. Use pnpm instead.`,
      };
    } else if (program === "git" && env[TAG_PUSH_OPT_OUT] !== "1") {
      const pushArgs = gitPushArgs(args);
      if (pushArgs?.some((a) => ALL_TAGS.has(a) || RELEASE_TAG.test(a))) {
        ask = {
          decision: "ask",
          reason: "This pushes a release tag, which publishes a public GitHub Release.",
        };
      }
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
