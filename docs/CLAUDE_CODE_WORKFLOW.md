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

## M5: LLM client

- I rejected the first `/new-feature` plan at the approval step, then approved it with manual edit approval, so every file edit was confirmed by hand. I also switched the model to Sonnet for this milestone.
- `.env.example` is blocked for Claude by a deny rule, so I added `OLLAMA_HOST` there myself. The `ship-pr` rule "never stage `.env*`" also matched `.env.example`, so I updated the skill to allow it (the file holds no secrets).
- First `code-reviewer` run found four real problems, all fixed: the retry re-sent an identical prompt at temperature 0; truncation (`done_reason`) was not detected; Ollama errors had no wrapper or timeout; `LlmJsonError` kept the full model output, which can contain resume and JD text. One finding was wrong: it called `?? ""` on `res.response` unnecessary, but `tsc` fails without it.
- I then asked for a 90s timeout, option validation and mock improvements after that review. A second review found two mock bugs that lint, tsc and tests had not caught: the mock did not re-export `LlmJsonError` and `LlmUnavailableError`, so `instanceof` would break under `vi.mock`, and call history leaked between tests. Fixed by moving the errors and constants into `errors.ts` and `defaults.ts`. Lesson: re-review after changes made post-review, not only before the first commit.
- After merging I ran `npm run ai:smoke` against a local `llama3.2`: `complete` returned in about 4.2s (includes model load) and `completeJson` in about 0.6s with `{ greeting: 'Hello, World!' }`, so the JSON `format` path works against the real model.
- Claude first ran the four `ship-pr` checks in a zsh `for` loop with unquoted commands; all four reported "command not found" (word splitting, not real failures). They were re-run individually.

### Known limitations
- `ollama-js` cannot cancel a non-streaming request, so after a timeout (`Promise.race`) the underlying request keeps running in the background. The caller gets `LlmUnavailableError` on time, but the call is not aborted.
- `complete()` returns truncated text silently when `num_predict` is hit (intentional); only `completeJson` reports truncation.
