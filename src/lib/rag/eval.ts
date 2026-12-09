// Pure scoring for scripts/rag-eval.ts. No I/O, no model calls.
import type { EvalQuestion } from "@/lib/schemas";
import type { AnswerResult } from "./answer";
import type { RetrievedChunk } from "./retrieve";

export type EvalInput = {
  question: EvalQuestion;
  /** Retrieval with no threshold, best first: gives the real top score. */
  candidates: readonly RetrievedChunk[];
  /** The chunks that passed the threshold and were given to the model. */
  used: readonly RetrievedChunk[];
  result: AnswerResult;
  latencyMs: number;
};

export type EvalScore = {
  id: string;
  question: string;
  answerable: boolean;
  /** (a) An expected source is among the used chunks. Null for unanswerable questions. */
  hit: boolean | null;
  topScore: number | null;
  retrieved: { label: string; score: number; used: boolean }[];
  /** (b) All keyword groups found and no forbidden keyword. Null for unanswerable questions. */
  keywordsOk: boolean | null;
  keywordsMissing: string[];
  forbiddenFound: string[];
  /** (c) At least one [n] and every [n] points to a used chunk. Null when the answer is a refusal. */
  citationsValid: boolean | null;
  citedNumbers: number[];
  refused: boolean;
  /** (d) Unanswerable question correctly refused. Null for answerable questions. */
  refusalCorrect: boolean | null;
  falseRefusal: boolean;
  latencyMs: number;
  answer: string;
};

export type ScoreRange = { min: number; max: number };

export type EvalSummary = {
  total: number;
  answerable: number;
  unanswerable: number;
  hitRate: number | null;
  keywordRate: number | null;
  citationRate: number | null;
  refusalRate: number | null;
  falseRefusals: number;
  forbiddenHits: number;
  /** Top similarity per question, split by answerability: for tuning RAG_MIN_SCORE. */
  topScores: { answerable: ScoreRange | null; unanswerable: ScoreRange | null };
};

export function applyThreshold(chunks: readonly RetrievedChunk[], minScore: number): RetrievedChunk[] {
  return chunks.filter((c) => c.score >= minScore);
}

function kindOf(chunk: RetrievedChunk): "application" | "document" {
  return chunk.sourceType === "DOCUMENT" ? "document" : "application";
}

const norm = (s: string): string => s.toLowerCase().replace(/[‘’]/g, "'");

export function scoreQuestion(input: EvalInput): EvalScore {
  const { question: q, candidates, used, result, latencyMs } = input;
  const answer = norm(result.answer);

  const hit = q.answerable
    ? used.some((c) =>
        q.expectedSources.some((e) => e.kind === kindOf(c) && norm(e.name) === norm(c.sourceName)),
      )
    : null;

  const keywordsMissing = q.keywords
    .map((group) => (typeof group === "string" ? [group] : group))
    .filter((alternatives) => !alternatives.some((k) => answer.includes(norm(k))))
    .map((alternatives) => alternatives.join(" | "));
  const forbiddenFound = q.forbiddenKeywords.filter((k) => answer.includes(norm(k)));

  const citationsValid = result.refused
    ? null
    : result.citedNumbers.length > 0 &&
      result.citedNumbers.every((n) => Number.isInteger(n) && n >= 1 && n <= used.length);

  const usedIds = new Set(used.map((c) => c.chunkId));
  return {
    id: q.id,
    question: q.question,
    answerable: q.answerable,
    hit,
    topScore: candidates[0]?.score ?? null,
    retrieved: candidates.map((c) => ({ label: c.label, score: c.score, used: usedIds.has(c.chunkId) })),
    keywordsOk: q.answerable ? keywordsMissing.length === 0 && forbiddenFound.length === 0 : null,
    keywordsMissing,
    forbiddenFound,
    citationsValid,
    citedNumbers: result.citedNumbers,
    refused: result.refused,
    refusalCorrect: q.answerable ? null : result.refused,
    falseRefusal: q.answerable && result.refused,
    latencyMs,
    answer: result.answer,
  };
}

function rate(values: readonly (boolean | null)[]): number | null {
  const counted = values.filter((v): v is boolean => v !== null);
  return counted.length === 0 ? null : counted.filter(Boolean).length / counted.length;
}

function range(values: readonly (number | null)[]): ScoreRange | null {
  const nums = values.filter((v): v is number => v !== null);
  return nums.length === 0 ? null : { min: Math.min(...nums), max: Math.max(...nums) };
}

export function summarize(scores: readonly EvalScore[]): EvalSummary {
  const answerable = scores.filter((s) => s.answerable);
  const unanswerable = scores.filter((s) => !s.answerable);
  return {
    total: scores.length,
    answerable: answerable.length,
    unanswerable: unanswerable.length,
    hitRate: rate(scores.map((s) => s.hit)),
    keywordRate: rate(scores.map((s) => s.keywordsOk)),
    citationRate: rate(scores.map((s) => s.citationsValid)),
    refusalRate: rate(scores.map((s) => s.refusalCorrect)),
    falseRefusals: answerable.filter((s) => s.falseRefusal).length,
    forbiddenHits: scores.filter((s) => s.forbiddenFound.length > 0).length,
    topScores: {
      answerable: range(answerable.map((s) => s.topScore)),
      unanswerable: range(unanswerable.map((s) => s.topScore)),
    },
  };
}
