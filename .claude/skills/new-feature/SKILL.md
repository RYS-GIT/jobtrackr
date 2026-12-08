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
4. Run `npm run lint`, `npx tsc --noEmit`, `npm run test`. Fix failures.
5. Summarize in 5 bullets: what changed, what was tested, anything left open.