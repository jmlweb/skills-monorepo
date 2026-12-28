// Import for its side effect, before any test spawns git.
// Git exports GIT_DIR and friends to hooks and `rebase -x`, and they override cwd: a test
// that runs `git init` and `git commit` in a temp dir would write to the real repo instead.
for (const key of Object.keys(process.env)) {
  if (key.startsWith("GIT_")) delete process.env[key];
}
