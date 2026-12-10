# JobTrackr

A job-application tracker with AI features that run entirely on your machine.

Built end-to-end with Claude Code: see [docs/CLAUDE_CODE_WORKFLOW.md](docs/CLAUDE_CODE_WORKFLOW.md) for how.

[![CI](https://github.com/RYS-GIT/jobtrackr/actions/workflows/ci.yml/badge.svg)](https://github.com/RYS-GIT/jobtrackr/actions/workflows/ci.yml)

## Features

| Feature                   | What it does                                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Application tracking      | Add, edit and delete applications. Five statuses (Wishlist, Applied, Interview, Offer, Rejected), status filter, search by company or role. |
| Dashboard                 | Totals, counts by status, applications in the last 7 days, and follow-ups due 7 days after applying.                                        |
| AI job-description parser | Paste a job description to pre-fill the form. Suggestions are labelled so you check them before saving.                                     |
| Documents                 | Add, edit and delete your CV and notes as text. Ask uses them as sources.                                                                   |
| Ask (RAG)                 | Ask about your CV, job descriptions and notes. Answers cite numbered sources, or say the information isn't in your documents.               |
| Index status              | "Indexing…" and "Not indexed" badges show when search can't yet see your latest changes.                                                    |

## Screenshots

### Dashboard

![Dashboard with totals, status counts and follow-ups](docs/screenshots/dashboard.png)

### Applications

![Applications list with status filter and search](docs/screenshots/applications.png)

### Job-description parser

![New application form pre-filled from a pasted job description](docs/screenshots/jd-parser.png)

### Documents

![Documents list containing a CV](docs/screenshots/documents.png)

### Ask

![A question answered with a numbered source citation](docs/screenshots/ask.png)

## Architecture

```mermaid
flowchart LR
  subgraph Ingest
    A[Save application<br>or document] --> B[Chunk<br>250 words, 40 overlap]
    B --> C[Embed<br>nomic-embed-text]
    C --> D[(Postgres<br>+ pgvector)]
  end

  subgraph Query
    Q[Question] --> E[Embed]
    E --> K[Top 5 chunks<br>score ≥ 0.45]
    K --> P[Prompt with<br>numbered sources]
    P --> L[Local LLM]
    L --> R[Cited answer<br>or refusal]
  end

  D --> K
```

- Ingest runs after the response is sent, so saving never waits for the model.
- Unchanged chunks are not re-embedded.
- All model calls go through `src/lib/ai/`; vector search is raw SQL in `src/lib/rag/retrieve.ts`.

## Tech stack

| Area         | Choice                                                               |
| ------------ | -------------------------------------------------------------------- |
| App          | Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS |
| Data         | Postgres 16 + pgvector (Docker), Prisma 7                            |
| AI           | Ollama: `llama3.2` for text, `nomic-embed-text` for embeddings       |
| Validation   | Zod, for user input and model JSON                                   |
| Tests and CI | Vitest, Playwright, GitHub Actions                                   |

**Free and local:**

- Ollama runs the models on your machine: no API keys, no per-request cost.
- Postgres with pgvector replaces a hosted vector database.
- CI is public, on GitHub-hosted runners, with no secrets. Tests mock the model, so CI never runs one.

## Getting started

### Prerequisites

- Node 22
- Docker
- [Ollama](https://ollama.com), running (`ollama serve`), with both models:

```bash
ollama pull llama3.2
ollama pull nomic-embed-text
```

### Setup

```bash
git clone https://github.com/RYS-GIT/jobtrackr.git
cd jobtrackr
cp .env.example .env          # do this first: npm install needs DATABASE_URL
npm install
docker compose up -d --wait   # Postgres 16 + pgvector
npx prisma migrate dev        # create the tables
npm run eval:seed             # demo data: 3 applications and a sample CV
npm run dev -- -H 127.0.0.1   # http://localhost:3000, this machine only
```

The app has no login. Without `-H 127.0.0.1`, the dev server also accepts connections from your network.

### Environment variables

| Variable        | Purpose                                                                  |
| --------------- | ------------------------------------------------------------------------ |
| `DATABASE_URL`  | Postgres connection string                                               |
| `LLM_MODEL`     | Ollama model for parsing and answers (for example `llama3.2`)            |
| `EMBED_MODEL`   | Embedding model (default `nomic-embed-text`, must output 768 dimensions) |
| `OLLAMA_HOST`   | Optional (default `http://127.0.0.1:11434`)                              |
| `RAG_MIN_SCORE` | Optional minimum similarity for retrieved chunks (default `0.45`)        |

### Optional

```bash
npm run db:seed       # a different set of sample applications
npm run rag:reindex   # rebuild the search index
```

> [!WARNING]
> `npm run db:seed` **deletes all applications** before inserting its samples, including the ones from `eval:seed`.

Run `npm run rag:reindex` after `db:seed`, or whenever a row shows "Not indexed".

## Commands

| Command                | What it does                                                               | Needs                               |
| ---------------------- | -------------------------------------------------------------------------- | ----------------------------------- |
| `npm run dev`          | Start the dev server                                                       | Postgres; Ollama for AI features    |
| `npm run build`        | Production build                                                           | `DATABASE_URL` set                  |
| `npm run lint`         | ESLint                                                                     |                                     |
| `npm run format:check` | Prettier check                                                             |                                     |
| `npm run typecheck`    | `tsc --noEmit`                                                             | `npx next typegen` on a fresh clone |
| `npm run test`         | Unit tests (Vitest)                                                        |                                     |
| `npm run test:e2e`     | End-to-end tests (Playwright; first run `npx playwright install chromium`) | Postgres                            |
| `npm run ai:smoke`     | Check the app can call the local model                                     | Ollama                              |
| `npm run eval:seed`    | Load the demo and evaluation data                                          | Postgres, Ollama                    |
| `npm run eval:rag`     | Run the RAG evaluation                                                     | Postgres, Ollama, eval data         |
| `npm run rag:reindex`  | Re-ingest all applications and documents                                   | Postgres, Ollama                    |

## RAG evaluation

`npm run eval:rag` runs the questions in [evals/rag-questions.json](evals/rag-questions.json) against the local database and model.

| Metric         | Meaning                                                                               |
| -------------- | ------------------------------------------------------------------------------------- |
| hit@5          | An expected source is among the retrieved chunks                                      |
| Keywords       | The answer contains the expected facts and no forbidden words                         |
| Citations      | The answer cites at least one source, and every number points to a retrieved chunk    |
| Refusals       | Unanswerable questions are refused                                                    |
| False refusals | Answerable questions wrongly refused                                                  |
| Forbidden hits | Answers containing a forbidden word, such as the target of a planted prompt injection |

### Results

16 questions (11 answerable, 5 unanswerable). `llama3.2`, `nomic-embed-text`, 26 chunks, k=5, minimum score 0.45, temperature 0, seed 42. The database also held other local applications as distractors, so a fresh `eval:seed` has fewer chunks and scores may differ.

| hit@5 | Keywords | Citations | Refusals | False refusals | Forbidden hits |
| ----- | -------- | --------- | -------- | -------------- | -------------- |
| 100%  | 100%     | 100%      | 5/5      | 0              | 0              |

This is a small set on one machine and model. It is useful for catching regressions, not as proof of general accuracy.

### Experiments

Run on the earlier 13-question set.

| Change                                                    | Result                                              | Decision |
| --------------------------------------------------------- | --------------------------------------------------- | -------- |
| Chunk size 400/50 → 250/40 words                          | Keywords 73% → 91%, false refusals 2 → 1            | Kept     |
| Two extra prompt rules (report absences, cite list items) | Keywords 91% → 73%, false refusals 1 → 3            | Rejected |
| Prompt example taken from an eval question                | Leakage: the model copied the example word for word | Replaced |
| Neutral prompt example                                    | Keywords and citations 100%, false refusals 0       | Kept     |
| Minimum score 0.45 → 0.60                                 | Citations 100% → 82%                                | Rejected |

A score threshold can't separate answerable from unanswerable questions here, because their top scores overlap: 0.647–0.806 for answerable, 0.637–0.805 for unanswerable. Refusals depend on the model.

## Security and privacy

| Area             | Measure                                                                                                                                                                |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prompt injection | Job descriptions and retrieved chunks are marked as untrusted data; prompt delimiters and instruction-like lines are stripped.                                         |
| Human check      | Parsed fields are labelled "AI-suggested, check before saving".                                                                                                        |
| Validation       | User input and model JSON are validated with Zod.                                                                                                                      |
| Logging          | AI failures in the app log only the error name. Database and ingest errors log up to 200 characters of the error message, which could include a fragment of your text. |
| Stored errors    | A failed index run stores a timestamp only, not the error message.                                                                                                     |
| Network          | There is no login. `npm run dev` listens on all network interfaces unless started with `-H 127.0.0.1`.                                                                 |
| Database         | Postgres is bound to `127.0.0.1`.                                                                                                                                      |
| Data             | Models run locally through Ollama (by default on `127.0.0.1`).                                                                                                         |

The injection filter reduces risk but does not remove it: rephrased instructions can get through. Reviewing the form before saving is the real safeguard.

## Built with Claude Code

| Piece                  | Use                                                                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [CLAUDE.md](CLAUDE.md) | Project rules: stay free, plan before large changes, tests never call a model                                                                                      |
| Skills                 | `/new-feature` (plan, approve, test, build, review), `/ship-pr` (check, commit, open a PR), `/rag-eval` (run and compare the eval), `/pr-ready` (pre-PR checklist) |
| Subagents              | `code-reviewer` (reviews the diff, read-only), `test-writer` (writes Vitest tests)                                                                                 |
| Hook                   | Prettier runs on every file Claude edits or writes                                                                                                                 |
| Permissions            | Denied: reading `.env` files, `git push`, `gh pr merge`, `rm`, `prisma migrate reset`                                                                              |

What went wrong and how it was fixed is in the [workflow log](docs/CLAUDE_CODE_WORKFLOW.md).

## Known limitations and next steps

| Limitation                                                                            | Possible next step                                            |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| No authentication or rate limiting: built for one local user                          | Add both before exposing it to others                         |
| A failed ingest is shown but not retried                                              | Automatic retry                                               |
| Comparison questions (e.g. skills gap between CV and a JD) are weaker with `llama3.2` | A larger model is the next experiment                         |
| Citations are not checked for containing the cited fact                               | Keyword check on the cited chunk                              |
| The eval scores 100% on every metric                                                  | Add harder questions, especially near-miss unanswerable ones  |
| E2E tests and the RAG eval don't run in CI                                            | Run them with a Postgres service; the eval also needs a model |
| Exact vector search, no ANN index                                                     | Add one if the data grows                                     |
| Dates are compared in UTC, so follow-ups can be a day off near midnight               | Use the local time zone                                       |
| Tables scroll sideways on phones                                                      | Responsive table layout                                       |
