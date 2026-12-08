---
name: ship
description: Verify, update from main, commit to a feature branch and open a PR, with confirmations. Use only when the user runs /ship.
disable-model-invocation: true
argument-hint: [optional commit message hint]
allowed-tools: Bash(git status) Bash(git branch --show-current) Bash(git diff:*) Bash(git log:*) Bash(git fetch:*) Bash(npm run lint) Bash(npx tsc --noEmit) Bash(npm run test:*) Bash(npm run build) Bash(gh pr list:*) Bash(gh pr view:*)
---

Follow these steps in order. Stop and report if any step fails. Never skip a confirmation.

## 1. Check the branch
- Run `git branch --show-current` and `git status`.
- If the branch is `main`: STOP and ask me:
  "You're on main. Commit to main, or create a feature branch?"
  If I choose a branch, suggest a name like `feat/<short-description>` and WAIT for me to confirm or change it, then create it with `git checkout -b <name>` (uncommitted changes move with it).

## 2. Update from main
- Run `git fetch origin`, then `git merge origin/main`.
- If there's a merge conflict: STOP, list the conflicting files, and ask how to proceed. Do not resolve conflicts on your own.

## 3. Verify everything
Run each, and report a one-line pass/fail per command (no full output):
- `npm run lint`
- `npx tsc --noEmit`
- `npm run test`
- `npm run build`
If any fail: fix them, re-run all four, and tell me what you changed. If you can't fix one, STOP and explain.

## 4. Commit
- Show me `git status` and a short summary of the changes.
- Propose a Conventional Commit message ($ARGUMENTS may hint at it) and WAIT for my OK.
- Never stage `.env*` or `.claude/settings.local.json`. Then commit.

## 5. Push
- Pushing is blocked for you. Ask me to run `git push -u origin <branch>` and WAIT until I say it's done.

## 6. Pull request
- Check `gh pr list --head <branch>` for an existing PR first.
- Draft a PR title and body (Summary, Changes, Testing with the step 3 results) and show it to me.
- Only after I confirm, create it with `gh pr create --title "..." --body "..."` and give me the link.
- Never merge the PR.