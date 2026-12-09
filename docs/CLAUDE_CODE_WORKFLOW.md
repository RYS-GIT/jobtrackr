# Claude Code workflow notes

A running log of what needed fixing or setting up while working with Claude Code.

## M1: setup

- `gh` wasn't installed or logged in. Installed with `brew install gh`, authenticated with `gh auth login`, and added read-only `gh` commands (`auth status`, `pr list/view/diff/checks`) to the allow list in `.claude/settings.json`.
- `npm i` resolved `prisma` to the 8.0 release candidate, whose CLI has no `migrate dev`. Pinned `prisma` and `@prisma/client` to 7.10.1.
- `git push` is in the deny list, so pushes are done by the user. The PR was created with `gh pr create` after login.
- Moved `app/` to `src/app/`. Deleting `.next` leaves a stale type cache; regenerate it with `npx next typegen`.

## M3: CRUD

- `/new-feature` listed out-of-scope items at the end of its plan. From that list I chose to do the delete confirmation, and deferred the e2e tests and the server action tests to stay on schedule.

## M4: Dashboard

- `/new-feature` asked me to define the follow-up rule, "this week" and the dashboard route before planning. I sent the plan back once to require `today` as a parameter and a UTC note.
- The first `code-reviewer` run found no bugs, and I took its suggestion to move the dashboard queries into tested helpers. The run before commit found that wishlist entries counted as recent applications (fixed). The `test-writer` subagent added 15 edge-case tests for the follow-up rule.
- Corrected afterwards: `npm run dev` reported an `instant` validation error on the `/` redirect, which lint, tests and build had not caught. Fixed with `export const instant = false`.
- `/usage` (last 24h, approximate, this machine): `/new-feature` used the most of any skill at 27%; each listed subagent was only 1–2%. It suggested running `/new-feature` on a cheaper model.

### Known limitations
- Dates are compared as UTC calendar days, matching how `appliedOn` is stored. Near midnight, the "Follow up" flag and the "Applied in last 7 days" count can be a day off from local time.
- E2E tests for filtering and the dashboard are deferred.
