import { createHash } from "node:crypto";
import { beforeEach, vi } from "vitest";
import { EMBED_DIM } from "../defaults";
import type { EmbedKind, embed as realEmbed } from "../embeddings";

export { EMBED_DIM } from "../defaults";
export { EmbeddingShapeError, LlmUnavailableError } from "../errors";
export const EMBED_PREFIXES: Record<EmbedKind, string> = {
  document: "search_document: ",
  query: "search_query: ",
};

let failure: Error | undefined;

/** Deterministic fake vector: same text, same vector. */
export function fakeVector(text: string): number[] {
  const digest = createHash("sha256").update(text).digest();
  return Array.from({ length: EMBED_DIM }, (_, i) => (digest[i % digest.length] ?? 0) / 255);
}

export const mockEmbeddings = {
  /** The next embed() call rejects with `err`. */
  failNext(err: Error): void {
    failure = err;
  },
  /** Every text embedded since the last reset, in call order. */
  get texts(): string[] {
    return embed.mock.calls.flatMap(([texts]) => texts);
  },
  reset(): void {
    failure = undefined;
  },
};

// Auto-reset so failures and recorded calls never leak between tests.
beforeEach(() => {
  mockEmbeddings.reset();
  embed.mockClear();
});

export const embed = vi.fn<typeof realEmbed>(async (texts) => {
  if (failure) {
    const err = failure;
    failure = undefined;
    throw err;
  }
  return texts.map(fakeVector);
});
