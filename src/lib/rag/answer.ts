import "server-only";
import type { ChunkSourceType } from "@/generated/prisma/enums";
import { complete, LlmUnavailableError } from "@/lib/ai/llm";
import {
  buildRagAnswerPrompt,
  cleanQuestion,
  RAG_ANSWER_NUM_PREDICT,
  RAG_NO_ANSWER,
  RAG_NUM_CTX,
  RAG_SEED,
} from "@/lib/ai/prompts/rag-answer";
import { askQuestionSchema } from "@/lib/schemas";
import { retrieve, type RetrievedChunk } from "./retrieve";

export const ASK_UNAVAILABLE_MESSAGE =
  "Couldn't reach the local AI. Is Ollama running? Start it and try again.";
const ASK_UNKNOWN_ERROR_MESSAGE = "Something went wrong while answering. Try again.";

export type Citation = {
  /** The [n] used in the answer text. */
  n: number;
  label: string;
  sourceType: ChunkSourceType;
  sourceId: string;
  href: string;
};

export type AnswerResult = {
  answer: string;
  refused: boolean;
  /** Valid citations, in first-cited order. */
  citations: Citation[];
  /** Every [n] in the answer, including numbers that match no source (for the eval). */
  citedNumbers: number[];
};

export type AskResult =
  ({ ok: true; retrieved: RetrievedChunk[] } & AnswerResult) | { ok: false; message: string };

// [1], [2] and grouped forms like [1, 3].
const CITATION_PATTERN = /\[(\d+(?:\s*,\s*\d+)*)\]/g;
const REFUSAL_PATTERN = /\b(?:don't|do not) have that in your documents\b/i;

export function parseCitedNumbers(answer: string): number[] {
  const numbers: number[] = [];
  for (const match of answer.matchAll(CITATION_PATTERN)) {
    for (const part of (match[1] ?? "").split(",")) numbers.push(Number(part.trim()));
  }
  return numbers;
}

const normalizeQuotes = (text: string): string => text.replace(/[‘’]/g, "'");

export function isRefusal(answer: string): boolean {
  return REFUSAL_PATTERN.test(normalizeQuotes(answer));
}

/** The reply opens with the refusal sentence (any citation after it does not make it an answer). */
function startsWithRefusal(answer: string): boolean {
  return /^(?:i\s+)?(?:don't|do not) have that in your documents\b/i.test(normalizeQuotes(answer).trim());
}

export function sourceHref(sourceType: ChunkSourceType, sourceId: string): string {
  const id = encodeURIComponent(sourceId);
  return sourceType === "DOCUMENT" ? `/documents/${id}/edit` : `/applications/${id}/edit`;
}

function toCitations(citedNumbers: readonly number[], chunks: readonly RetrievedChunk[]): Citation[] {
  const seen = new Set<number>();
  const citations: Citation[] = [];
  for (const n of citedNumbers) {
    const chunk = chunks[n - 1];
    if (!chunk || seen.has(n)) continue;
    seen.add(n);
    citations.push({
      n,
      label: chunk.label,
      sourceType: chunk.sourceType,
      sourceId: chunk.sourceId,
      href: sourceHref(chunk.sourceType, chunk.sourceId),
    });
  }
  return citations;
}

/**
 * Answers from `chunks` only (numbered from 1 in order). With no chunks, or a question that is empty
 * once sanitized, it refuses without calling the model. An answer counts as refused when it opens with
 * the refusal sentence, or uses it anywhere and cites nothing valid.
 */
export async function answerFromChunks(
  question: string,
  chunks: readonly RetrievedChunk[],
): Promise<AnswerResult> {
  if (chunks.length === 0 || cleanQuestion(question) === "") {
    return { answer: RAG_NO_ANSWER, refused: true, citations: [], citedNumbers: [] };
  }
  const prompt = buildRagAnswerPrompt(question, chunks);
  const answer = (
    await complete(prompt, {
      numPredict: RAG_ANSWER_NUM_PREDICT,
      numCtx: RAG_NUM_CTX,
      temperature: 0,
      seed: RAG_SEED,
    })
  ).trim();
  const citedNumbers = parseCitedNumbers(answer);
  const citations = toCitations(citedNumbers, chunks);
  const refused = answer === "" || startsWithRefusal(answer) || (isRefusal(answer) && citations.length === 0);
  return {
    answer: answer === "" ? RAG_NO_ANSWER : answer,
    refused,
    citations: refused ? [] : citations,
    citedNumbers,
  };
}

/** For the /ask action: validates, retrieves and answers; never throws. */
export async function askQuestion(input: unknown): Promise<AskResult> {
  const question = askQuestionSchema.safeParse(input);
  if (!question.success) {
    return { ok: false, message: question.error.issues[0]?.message ?? "Invalid question" };
  }

  try {
    const retrieved = await retrieve(question.data);
    const result = await answerFromChunks(question.data, retrieved);
    return { ok: true, retrieved, ...result };
  } catch (err) {
    // Never echo the error text: it can contain document text or the question.
    if (err instanceof LlmUnavailableError) return { ok: false, message: ASK_UNAVAILABLE_MESSAGE };
    console.error("RAG answer failed:", err instanceof Error ? err.name : "unknown error");
    return { ok: false, message: ASK_UNKNOWN_ERROR_MESSAGE };
  }
}
