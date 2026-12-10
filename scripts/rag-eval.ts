// RAG evaluation: runs evals/rag-questions.json against the local DB and Ollama, writes
// evals/results/latest.json (the previous run moves to previous.json) and prints a short table.
import "dotenv/config";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getAiConfig } from "../src/lib/ai/config";
import { LlmUnavailableError } from "../src/lib/ai/errors";
import { RAG_SEED } from "../src/lib/ai/prompts/rag-answer";
import { db } from "../src/lib/db";
import { answerFromChunks } from "../src/lib/rag/answer";
import {
  applyThreshold,
  scoreQuestion,
  summarize,
  type EvalScore,
  type ScoreRange,
} from "../src/lib/rag/eval";
import { retrieve } from "../src/lib/rag/retrieve";
import { evalQuestionsFileSchema, type EvalQuestion } from "../src/lib/schemas";

const K = 5;
const EVALS_DIR = join(process.cwd(), "evals");
const RESULTS_DIR = join(EVALS_DIR, "results");
const LATEST = join(RESULTS_DIR, "latest.json");
const PREVIOUS = join(RESULTS_DIR, "previous.json");
const PENDING = join(RESULTS_DIR, "latest.json.tmp");

function loadQuestions(): EvalQuestion[] {
  const raw: unknown = JSON.parse(readFileSync(join(EVALS_DIR, "rag-questions.json"), "utf8"));
  return evalQuestionsFileSchema.parse(raw);
}

/** Expected sources that do not exist in the DB (matched like the scorer: case-insensitive name). */
async function missingSources(questions: EvalQuestion[]): Promise<string[]> {
  const wanted = new Map<string, EvalQuestion["expectedSources"][number]>();
  for (const s of questions.flatMap((q) => q.expectedSources))
    wanted.set(`${s.kind}:${s.name.toLowerCase()}`, s);
  const missing: string[] = [];
  for (const s of wanted.values()) {
    const count =
      s.kind === "application"
        ? await db.application.count({ where: { company: { equals: s.name, mode: "insensitive" } } })
        : await db.document.count({ where: { title: { equals: s.name, mode: "insensitive" } } });
    if (count === 0) missing.push(`${s.kind} "${s.name}"`);
  }
  return missing;
}

async function chunkCounts(): Promise<{ total: number; bySourceType: Record<string, number> }> {
  const groups = await db.chunk.groupBy({ by: ["sourceType"], _count: { _all: true } });
  const bySourceType = Object.fromEntries(groups.map((g) => [g.sourceType, g._count._all]));
  return { total: groups.reduce((sum, g) => sum + g._count._all, 0), bySourceType };
}

const mark = (v: boolean | null): string => (v === null ? "-" : v ? "✓" : "✗");
const pct = (v: number | null): string => (v === null ? "n/a" : `${Math.round(v * 100)}%`);
const fmtRange = (r: ScoreRange | null): string => (r ? `${r.min.toFixed(3)}–${r.max.toFixed(3)}` : "n/a");

function printTable(scores: EvalScore[]): void {
  const idWidth = Math.max(2, ...scores.map((s) => s.id.length));
  console.log(`${"id".padEnd(idWidth)}  hit  kw  cite  refuse  top`);
  for (const s of scores) {
    const forbidden = s.forbiddenFound.length > 0 ? `  FORBIDDEN: ${s.forbiddenFound.join(", ")}` : "";
    console.log(
      `${s.id.padEnd(idWidth)}  ${mark(s.hit).padEnd(3)}  ${mark(s.keywordsOk).padEnd(2)}  ${mark(s.citationsValid).padEnd(4)}  ` +
        `${mark(s.refusalCorrect ?? (s.falseRefusal ? false : null)).padEnd(6)}  ${s.topScore?.toFixed(3) ?? "-"}${forbidden}`,
    );
  }
}

async function main(): Promise<void> {
  const questions = loadQuestions();
  const config = getAiConfig();

  const missing = await missingSources(questions);
  if (missing.length > 0) {
    console.error(`Missing eval data: ${missing.join(", ")}. Run \`npm run eval:seed\` first.`);
    process.exitCode = 1;
    return;
  }

  const chunks = await chunkCounts();
  console.log(
    `LLM ${config.llmModel}, embeddings ${config.embedModel}, k=${K}, minScore=${config.ragMinScore}, ` +
      `${chunks.total} chunks in DB. ${questions.length} questions…`,
  );

  const scores: EvalScore[] = [];
  for (const question of questions) {
    const started = Date.now();
    const candidates = await retrieve(question.question, { k: K, minScore: 0 });
    const used = applyThreshold(candidates, config.ragMinScore);
    const result = await answerFromChunks(question.question, used);
    scores.push(scoreQuestion({ question, candidates, used, result, latencyMs: Date.now() - started }));
  }
  const summary = summarize(scores);

  const report = {
    runAt: new Date().toISOString(),
    models: { llm: config.llmModel, embed: config.embedModel },
    k: K,
    minScore: config.ragMinScore,
    sampling: { temperature: 0, seed: RAG_SEED },
    chunks,
    summary,
    questions: scores,
  };
  // Write the new report in full before touching the old one, so a failed write never loses the baseline.
  mkdirSync(RESULTS_DIR, { recursive: true });
  writeFileSync(PENDING, `${JSON.stringify(report, null, 2)}\n`);
  if (existsSync(LATEST)) renameSync(LATEST, PREVIOUS);
  renameSync(PENDING, LATEST);

  console.log("");
  printTable(scores);
  console.log("");
  console.log(
    `hit@${K} ${pct(summary.hitRate)} · keywords ${pct(summary.keywordRate)} · citations ${pct(summary.citationRate)} · ` +
      `refusals ${pct(summary.refusalRate)} · false refusals ${summary.falseRefusals} · forbidden hits ${summary.forbiddenHits}`,
  );
  console.log(
    `top score: answerable ${fmtRange(summary.topScores.answerable)}, unanswerable ${fmtRange(summary.topScores.unanswerable)} ` +
      `(threshold ${config.ragMinScore})`,
  );
  console.log(`Wrote ${LATEST}`);
}

main()
  .catch((err: unknown) => {
    if (err instanceof LlmUnavailableError) console.error(`Ollama is not reachable: ${err.message}`);
    // Message only: never print chunk content.
    else console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
