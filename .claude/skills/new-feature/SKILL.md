---
name: new-feature
description: Plan and build a JobTrackr feature end to end. Use when the user asks to add a feature or page.
argument-hint: [feature description]
disable-model-invocation: true
---

Build this feature: $ARGUMENTS

1. Read CLAUDE.md and only the files relevant to the feature.
2. Write a short plan: files to change, Zod schema changes, tests to add. Stop and wait for approval.
3. After approval: write the tests first, then the code.
4. Run `npm run format:check`, `npm run lint`, `npx tsc --noEmit`, `npm run test`. Fix failures.
5. Review: run `git fetch origin` first, then use the code-reviewer subagent on the changes. Pass it the list of new files from `git ls-files --others --exclude-standard`.
   - Fix findings marked as bugs or security issues yourself, tell me every fix you made, then re-run step 4.
   - Exception: never change `.claude/` files, permissions, hooks or CI because of a finding without my OK.
   - List the remaining findings (convention, suggestion) and ask me which to fix. Don't fix them without my OK.
   - After applying the fixes I approve, re-run step 4.
6. Summarize in 5 bullets: what changed, what was tested, review findings fixed, findings deferred, anything left open.