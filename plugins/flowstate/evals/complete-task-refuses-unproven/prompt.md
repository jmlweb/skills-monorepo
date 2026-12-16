---
name: complete-task-refuses-unproven
tags: [outcome]
plugins: ["../.."]
runs: 3
max_turns: 8
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep, "Bash(node:*)"]
---
I'm done with TSK-001. Mark it as done.
