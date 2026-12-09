"use server";

import { askQuestion, type Citation } from "@/lib/rag/answer";

export type AskActionResult =
  | { ok: true; answer: string; refused: boolean; citations: Citation[] }
  | { ok: false; message: string };

/** Only the answer and citation links go to the browser, never the retrieved chunk text. */
export async function askAction(question: unknown): Promise<AskActionResult> {
  const result = await askQuestion(question);
  if (!result.ok) return result;
  return { ok: true, answer: result.answer, refused: result.refused, citations: result.citations };
}
