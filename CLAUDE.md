# JobTrackr

AI-assisted job-application tracker. Next.js 16 App Router, TypeScript (strict), Tailwind, Prisma + Postgres/pgvector, Zod, Ollama (local LLM + embeddings).
Hard rule: the project must stay free. No paid APIs, SDKs, services or hosting.

## Commands

- Models: `ollama serve` must be running; models in .env (LLM_MODEL, EMBED_MODEL)
- Env: copy `.env.example` to `.env` (DATABASE_URL, LLM_MODEL, EMBED_MODEL, optional OLLAMA_HOST)
- DB: `docker compose up -d --wait` (Postgres 16 + pgvector), then `npx prisma migrate dev --name <name>` after schema edits; `npx prisma generate` regenerates the client (output `src/generated/prisma`, gitignored; also runs on `npm install`)
- Dev: `npm run dev`
- Format check + lint + typecheck: `npm run format:check && npm run lint && npm run typecheck`
- Unit tests: `npm run test` (Vitest) — single file: `npx vitest run path/to/file`
- E2E: `npm run test:e2e` (Playwright, chromium; starts `npm run dev` itself; first time: `npx playwright install chromium`)
- RAG eval: `npm run eval:rag` (needs Ollama running)
- RAG backfill: `npm run rag:reindex` re-ingests all applications and documents (unchanged chunks are not re-embedded; needs Ollama)

## Structure

- `src/app/` routes and pages; server actions in `src/app/**/actions.ts`
- `src/lib/ai/` the only place that calls Ollama; prompts in `src/lib/ai/prompts/`
- `src/lib/rag/` chunking, ingest, retrieval, answer building
- `src/lib/` db client, Zod schemas, pure helpers (unit-test these)
- `src/components/ui/` shared UI components; colour and radius tokens are in `src/app/globals.css`

## Conventions

- Server Components by default; `"use client"` only when needed
- Validate all input and every LLM JSON response with Zod (`src/lib/schemas.ts`)
- Model names come from env via `src/lib/ai/config.ts`, never hardcoded
- Vector search uses raw SQL in `retrieve.ts` only; vectors are 768-dim (nomic-embed-text)
- No `any`. Named exports only. Tailwind only.

## Workflow rules

- For any change over ~50 lines, propose a plan first and wait for approval
- Never add a dependency or service that costs money; ask first if unsure
- Tests and CI never call a model: mock `llm.ts` and `embeddings.ts`
- Keep prompts short; cap output with num_predict
- Run lint, typecheck and tests before saying "done"; after changing RAG prompts, chunking, embeddings or models, remind me to run /rag-eval
- Never read or edit `.env`; never commit secrets
- Conventional Commit messages (feat:, fix:, test:)
- Never run git commit directly. If I ask to commit, tell me to run /ship-pr.

## Compact instructions

When compacting, keep: files changed, failing tests, eval scores, decisions made, next step.
