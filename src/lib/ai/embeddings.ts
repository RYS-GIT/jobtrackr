// Build fails if a Client Component imports this module. Scripts must run with `--conditions=react-server`.
import "server-only";
import { Ollama } from "ollama";
import { z } from "zod";
import { embeddingsSchema, embedOptionsSchema } from "@/lib/schemas";
import { getAiConfig } from "./config";
import { withDeadline } from "./deadline";
import { DEFAULT_TIMEOUT_MS, EMBED_BATCH_SIZE } from "./defaults";
import { EmbeddingShapeError, LlmUnavailableError } from "./errors";

export { EMBED_DIM } from "./defaults";
export { EmbeddingShapeError, LlmUnavailableError } from "./errors";

export type EmbedKind = "document" | "query";
export type EmbedOptions = z.infer<typeof embedOptionsSchema>;

// nomic-embed-text is trained with task prefixes; retrieval quality drops without them.
export const EMBED_PREFIXES: Record<EmbedKind, string> = {
  document: "search_document: ",
  query: "search_query: ",
};

let client: Ollama | undefined;

function getClient(): Ollama {
  client ??= new Ollama({ host: getAiConfig().host });
  return client;
}

/** Embeds `texts` in order. Chunks use kind "document", user questions use "query". */
export async function embed(
  texts: string[],
  kind: EmbedKind,
  rawOpts: EmbedOptions = {},
): Promise<number[][]> {
  if (texts.length === 0) return [];
  const opts = embedOptionsSchema.parse(rawOpts);
  const model = getAiConfig().embedModel;
  // One deadline for all batches, like completeJson's retries.
  const totalMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const deadline = Date.now() + totalMs;
  const input = texts.map((t) => EMBED_PREFIXES[kind] + t);
  const vectors: number[][] = [];

  for (let start = 0; start < input.length; start += EMBED_BATCH_SIZE) {
    const batch = input.slice(start, start + EMBED_BATCH_SIZE);
    let raw: unknown;
    try {
      raw = (await withDeadline(getClient().embed({ model, input: batch }), deadline, totalMs)).embeddings;
    } catch (err) {
      throw new LlmUnavailableError(model, err);
    }
    const parsed = embeddingsSchema.length(batch.length).safeParse(raw);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
        .join("; ");
      throw new EmbeddingShapeError(model, issues);
    }
    vectors.push(...parsed.data);
  }
  return vectors;
}
