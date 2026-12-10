import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { ChunkSourceType } from "@/generated/prisma/enums";
import { getAiConfig } from "@/lib/ai/config";
import { EmbeddingShapeError, embed } from "@/lib/ai/embeddings";
import { db } from "@/lib/db";
import { errorSummary } from "@/lib/log";
import { buildChunkHeader, chunkText, withHeader } from "./chunk";

type Tx = Prisma.TransactionClient;

export type IngestResult = { embedded: number; reused: number; total: number; skipped: boolean };

export const APPLICATION_SOURCE_TYPES = [
  ChunkSourceType.APPLICATION_JD,
  ChunkSourceType.APPLICATION_NOTES,
] as const satisfies readonly ChunkSourceType[];

/** The model is part of the hash, so switching EMBED_MODEL re-embeds everything on the next ingest. */
export function hashChunk(model: string, content: string): string {
  return createHash("sha256").update(`${model}\n${content}`).digest("hex");
}

// Prisma's default 5s interactive-transaction timeout includes waiting for the source lock,
// which a concurrent run on the same source may hold while writing many chunks.
const WRITE_TX_OPTIONS = { timeout: 30_000 } as const;

const toVectorLiteral = (v: number[]): string => `[${v.join(",")}]`;

/** Serializes every chunk write for one source within the current transaction. */
async function lockSource(tx: Tx, type: ChunkSourceType, id: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${type}:${id}`}))`;
}

/** Deletes a source's chunks inside `tx`, holding the same locks ingest uses. */
export async function deleteSourceChunks(
  tx: Tx,
  types: ChunkSourceType | readonly ChunkSourceType[],
  id: string,
): Promise<void> {
  const list = typeof types === "string" ? [types] : types;
  for (const type of list) await lockSource(tx, type, id);
  await tx.chunk.deleteMany({ where: { sourceId: id, sourceType: { in: [...list] } } });
}

export type IngestOptions = {
  /** Checked under the source lock; when false, a newer run or a delete has won and nothing is written. */
  stillCurrent?: (tx: Tx) => Promise<boolean>;
};

/**
 * Replaces the chunks of one source with chunks of `text`, each prefixed by `header`.
 * Only chunks whose content hash is new are embedded; the rest reuse their stored vector. Throws on failure.
 */
export async function ingestSource(
  type: ChunkSourceType,
  id: string,
  text: string | null,
  header: string,
  options: IngestOptions = {},
): Promise<IngestResult> {
  const model = getAiConfig().embedModel;
  const chunks = withHeader(header, chunkText(text ?? "")).map((content) => ({
    content,
    hash: hashChunk(model, content),
  }));

  // Read and embed outside the transaction so no lock is held while Ollama works.
  const existing = await db.$queryRaw<{ contentHash: string; embedding: string }[]>`
    SELECT "contentHash", embedding::text AS embedding
    FROM "Chunk" WHERE "sourceType" = ${type}::"ChunkSourceType" AND "sourceId" = ${id}`;
  const known = new Map(existing.map((row) => [row.contentHash, row.embedding]));

  const missing = [...new Set(chunks.map((c) => c.hash).filter((h) => !known.has(h)))];
  const contentByHash = new Map(chunks.map((c) => [c.hash, c.content]));
  const vectors = await embed(
    missing.map((h) => contentByHash.get(h) ?? ""),
    "document",
  );
  if (vectors.length !== missing.length) {
    throw new EmbeddingShapeError(model, `expected ${missing.length} vectors, got ${vectors.length}`);
  }
  missing.forEach((h, i) => known.set(h, toVectorLiteral(vectors[i] as number[])));

  return db.$transaction(async (tx) => {
    await lockSource(tx, type, id);
    if (options.stillCurrent && !(await options.stillCurrent(tx))) {
      return { embedded: 0, reused: 0, total: 0, skipped: true };
    }
    await tx.chunk.deleteMany({ where: { sourceType: type, sourceId: id } });
    for (const [index, chunk] of chunks.entries()) {
      await tx.$executeRaw`
        INSERT INTO "Chunk" (id, "sourceType", "sourceId", "chunkIndex", content, "contentHash", embedding)
        VALUES (${randomUUID()}, ${type}::"ChunkSourceType", ${id}, ${index}, ${chunk.content},
                ${chunk.hash}, ${known.get(chunk.hash)}::vector)`;
    }
    return {
      embedded: missing.length,
      reused: chunks.length - missing.length,
      total: chunks.length,
      skipped: false,
    };
  }, WRITE_TX_OPTIONS);
}

function sumResults(results: IngestResult[]): IngestResult {
  return results.reduce(
    (acc, r) => ({
      embedded: acc.embedded + r.embedded,
      reused: acc.reused + r.reused,
      total: acc.total + r.total,
      skipped: acc.skipped || r.skipped,
    }),
    { embedded: 0, reused: 0, total: 0, skipped: false },
  );
}

export type IndexedSource = "application" | "document";

// Index status is written with raw SQL because a Prisma update would bump @updatedAt, which is the very
// version being recorded. No JS Date is passed into these queries: the version check goes through the
// typed client, and indexedVersion is copied from the row's own updatedAt column.

/** Records `version` as indexed if the row still has it. Returns false when a newer save has won. */
async function markIndexed(kind: IndexedSource, id: string, version: Date): Promise<boolean> {
  return db.$transaction(async (tx) => {
    // Row lock: a concurrent save waits, so updatedAt cannot change between the check and the update.
    if (kind === "application") {
      await tx.$executeRaw`SELECT 1 FROM "Application" WHERE id = ${id} FOR UPDATE`;
      if ((await tx.application.count({ where: { id, updatedAt: version } })) !== 1) return false;
      await tx.$executeRaw`
        UPDATE "Application" SET "indexedVersion" = "updatedAt", "indexFailedAt" = NULL WHERE id = ${id}`;
    } else {
      await tx.$executeRaw`SELECT 1 FROM "Document" WHERE id = ${id} FOR UPDATE`;
      if ((await tx.document.count({ where: { id, updatedAt: version } })) !== 1) return false;
      await tx.$executeRaw`
        UPDATE "Document" SET "indexedVersion" = "updatedAt", "indexFailedAt" = NULL WHERE id = ${id}`;
    }
    return true;
  });
}

/** Records a failed ingest so the list pages can show it. Never throws. */
export async function markIndexFailed(kind: IndexedSource, id: string): Promise<void> {
  try {
    // UTC wall time, matching how Prisma stores DateTime in timestamp(3) columns.
    if (kind === "application") {
      await db.$executeRaw`UPDATE "Application" SET "indexFailedAt" = (now() AT TIME ZONE 'UTC') WHERE id = ${id}`;
    } else {
      await db.$executeRaw`UPDATE "Document" SET "indexFailedAt" = (now() AT TIME ZONE 'UTC') WHERE id = ${id}`;
    }
  } catch (err) {
    console.error("[rag] could not record index failure", { source: kind, id, error: errorSummary(err) });
  }
}

/** Re-ingests an application from its current DB row (or drops its chunks if it is gone). Throws on failure. */
export async function syncApplication(id: string): Promise<IngestResult> {
  const app = await db.application.findUnique({
    where: { id },
    select: { company: true, role: true, jdText: true, notes: true, updatedAt: true },
  });
  if (!app) {
    await db.$transaction((tx) => deleteSourceChunks(tx, APPLICATION_SOURCE_TYPES, id));
    return { embedded: 0, reused: 0, total: 0, skipped: false };
  }
  const stillCurrent = async (tx: Tx): Promise<boolean> =>
    (await tx.application.count({ where: { id, updatedAt: app.updatedAt } })) === 1;
  const results: IngestResult[] = [];
  for (const [type, text] of [
    [ChunkSourceType.APPLICATION_JD, app.jdText],
    [ChunkSourceType.APPLICATION_NOTES, app.notes],
  ] as const) {
    const header = buildChunkHeader({ kind: type, company: app.company, role: app.role });
    results.push(await ingestSource(type, id, text, header, { stillCurrent }));
  }
  const result = sumResults(results);
  // A skipped run lost to a newer save; that save's own run records the status.
  if (!result.skipped) await markIndexed("application", id, app.updatedAt);
  return result;
}

/** Re-ingests a document from its current DB row (or drops its chunks if it is gone). Throws on failure. */
export async function syncDocument(id: string): Promise<IngestResult> {
  const doc = await db.document.findUnique({
    where: { id },
    select: { title: true, content: true, type: true, updatedAt: true },
  });
  if (!doc) {
    await db.$transaction((tx) => deleteSourceChunks(tx, ChunkSourceType.DOCUMENT, id));
    return { embedded: 0, reused: 0, total: 0, skipped: false };
  }
  const header = buildChunkHeader({ kind: "DOCUMENT", title: doc.title, type: doc.type });
  const result = await ingestSource(ChunkSourceType.DOCUMENT, id, doc.content, header, {
    stillCurrent: async (tx) => (await tx.document.count({ where: { id, updatedAt: doc.updatedAt } })) === 1,
  });
  if (!result.skipped) await markIndexed("document", id, doc.updatedAt);
  return result;
}

// Never log chunk content: it holds CV and JD text. errorSummary caps the message.
function logFailure(source: IndexedSource, id: string, err: unknown): void {
  console.error("[rag] ingest failed", { source, id, error: errorSummary(err) });
}

/** For server actions: never throws, so a save succeeds even when Ollama is down. */
export async function ingestApplication(id: string): Promise<void> {
  try {
    await syncApplication(id);
  } catch (err) {
    logFailure("application", id, err);
    await markIndexFailed("application", id);
  }
}

/** For server actions: never throws, so a save succeeds even when Ollama is down. */
export async function ingestDocument(id: string): Promise<void> {
  try {
    await syncDocument(id);
  } catch (err) {
    logFailure("document", id, err);
    await markIndexFailed("document", id);
  }
}
