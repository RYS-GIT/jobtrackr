import "server-only";
import type { ChunkSourceType } from "@/generated/prisma/enums";
import { getAiConfig } from "@/lib/ai/config";
import { EmbeddingShapeError, embed } from "@/lib/ai/embeddings";
import { db } from "@/lib/db";
import { chunkSourceTypeSchema, retrieveOptionsSchema, type RetrieveOptions } from "@/lib/schemas";

export type RetrievedChunk = {
  chunkId: string;
  content: string;
  /** Cosine similarity, 1 = identical direction. */
  score: number;
  sourceType: ChunkSourceType;
  sourceId: string;
  /** Company for applications, title for documents: a stable name for evals. */
  sourceName: string;
  /** What the UI shows, e.g. "Acme — Backend Engineer (notes)" or "My CV". */
  label: string;
};

type Row = {
  chunkId: string;
  content: string;
  score: number;
  sourceType: ChunkSourceType;
  sourceId: string;
  company: string | null;
  role: string | null;
  title: string | null;
};

const ALL_SOURCE_TYPES = chunkSourceTypeSchema.options;

function toLabel(row: Row): { sourceName: string; label: string } {
  if (row.sourceType === "DOCUMENT") {
    const title = row.title ?? "Untitled document";
    return { sourceName: title, label: title };
  }
  const company = row.company ?? "Unknown company";
  const base = row.role ? `${company} — ${row.role}` : company;
  return { sourceName: company, label: row.sourceType === "APPLICATION_NOTES" ? `${base} (notes)` : base };
}

/**
 * Embeds `question` as a query and returns the `k` most similar chunks whose source still exists,
 * best first, dropping any below the similarity threshold (option, else RAG_MIN_SCORE).
 */
export async function retrieve(question: string, rawOpts: RetrieveOptions = {}): Promise<RetrievedChunk[]> {
  const opts = retrieveOptionsSchema.parse(rawOpts);
  const minScore = opts.minScore ?? getAiConfig().ragMinScore;
  const types = opts.sourceTypes ?? [...ALL_SOURCE_TYPES];

  const [vector] = await embed([question], "query");
  if (!vector) throw new EmbeddingShapeError(getAiConfig().embedModel, "expected 1 vector, got 0");
  const literal = `[${vector.join(",")}]`;

  // Exact (sequential) cosine search; fine at this size. The joins drop chunks whose source is gone.
  const rows = await db.$queryRaw<Row[]>`
    WITH q AS (SELECT ${literal}::vector AS v)
    SELECT c.id AS "chunkId", c.content, c."sourceType", c."sourceId",
           (1 - (c.embedding <=> q.v))::float8 AS score,
           a.company, a.role, d.title
    FROM "Chunk" c
    CROSS JOIN q
    LEFT JOIN "Application" a
      ON c."sourceType" IN ('APPLICATION_JD', 'APPLICATION_NOTES') AND a.id = c."sourceId"
    LEFT JOIN "Document" d
      ON c."sourceType" = 'DOCUMENT' AND d.id = c."sourceId"
    WHERE c."sourceType" = ANY(${types}::text[]::"ChunkSourceType"[])
      AND (a.id IS NOT NULL OR d.id IS NOT NULL)
    ORDER BY c.embedding <=> q.v
    LIMIT ${opts.k}`;

  return rows
    .filter((row) => row.score >= minScore)
    .map((row) => ({
      chunkId: row.chunkId,
      content: row.content,
      score: row.score,
      sourceType: row.sourceType,
      sourceId: row.sourceId,
      ...toLabel(row),
    }));
}
