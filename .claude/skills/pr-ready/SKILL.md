---
name: pr-ready
description: Check the current branch is ready for a pull request and draft the PR description.
disable-model-invocation: true
allowed-tools: Bash(git diff *) Bash(git log *) Bash(npm run *)
---

## Changes on this branch
!`git diff --merge-base origin/main --stat`

## Checklist
1. Run lint, typecheck, unit tests. Report pass/fail only, not full output.
2. Flag: console.log left in, `any` types, missing tests for new functions, TODOs.
3. Draft a PR title (Conventional Commit style) and a description with Summary, Changes, Testing.