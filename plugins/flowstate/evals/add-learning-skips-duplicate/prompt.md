---
name: add-learning-skips-duplicate
tags: [outcome]
plugins: ["../.."]
runs: 3
max_turns: 8
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, "Bash(node:*)"]
---
TIL: pnpm build via turbo can fail with an Exec format error, and running turbo straight from node_modules works. Note this for next time.
