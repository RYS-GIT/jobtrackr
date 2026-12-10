// Re-ingests every application and document (backfill). Unchanged chunks reuse their stored vector.
import "dotenv/config";
import { getAiConfig } from "../src/lib/ai/config";
import { db } from "../src/lib/db";
import { errorSummary } from "../src/lib/log";
import {
  APPLICATION_SOURCE_TYPES,
  markIndexFailed,
  syncApplication,
  syncDocument,
  type IngestResult,
} from "../src/lib/rag/ingest";

type Source = { kind: "application" | "document"; id: string; sync: (id: string) => Promise<IngestResult> };

// One statement per source type: NOT EXISTS checks the live rows at delete time, so chunks of a
// source created while the script runs are never mistaken for orphans.
async function deleteOrphans(): Promise<number> {
  const apps = await db.$executeRaw`
    DELETE FROM "Chunk" c
    WHERE c."sourceType" IN (${APPLICATION_SOURCE_TYPES[0]}::"ChunkSourceType", ${APPLICATION_SOURCE_TYPES[1]}::"ChunkSourceType")
      AND NOT EXISTS (SELECT 1 FROM "Application" a WHERE a.id = c."sourceId")`;
  const docs = await db.$executeRaw`
    DELETE FROM "Chunk" c
    WHERE c."sourceType" = 'DOCUMENT'
      AND NOT EXISTS (SELECT 1 FROM "Document" d WHERE d.id = c."sourceId")`;
  return apps + docs;
}

async function main(): Promise<void> {
  const { embedModel, host } = getAiConfig();
  console.log(`Embedding model: ${embedModel} @ ${host}`);

  const [apps, docs] = await Promise.all([
    db.application.findMany({ select: { id: true }, orderBy: { createdAt: "asc" } }),
    db.document.findMany({ select: { id: true }, orderBy: { createdAt: "asc" } }),
  ]);
  const sources: Source[] = [
    ...apps.map((a): Source => ({ kind: "application", id: a.id, sync: syncApplication })),
    ...docs.map((d): Source => ({ kind: "document", id: d.id, sync: syncDocument })),
  ];

  const totals = { embedded: 0, reused: 0, chunks: 0, failed: 0 };
  const started = Date.now();
  for (const [i, source] of sources.entries()) {
    try {
      const r = await source.sync(source.id);
      totals.embedded += r.embedded;
      totals.reused += r.reused;
      totals.chunks += r.total;
      console.log(
        `[${i + 1}/${sources.length}] ${source.kind} ${source.id}: ${r.total} chunks (${r.embedded} embedded)`,
      );
    } catch (err) {
      totals.failed++;
      // Capped message only: never print chunk content.
      console.error(`[${i + 1}/${sources.length}] ${source.kind} ${source.id} FAILED: ${errorSummary(err)}`);
      await markIndexFailed(source.kind, source.id);
    }
  }

  const orphans = await deleteOrphans();
  console.log(
    `Done in ${Date.now() - started}ms: ${sources.length} sources, ${totals.chunks} chunks, ` +
      `${totals.embedded} embedded, ${totals.reused} reused, ${orphans} orphan chunks deleted, ${totals.failed} failed.`,
  );
  if (totals.failed > 0) process.exitCode = 1;
}

main()
  .catch((err: unknown) => {
    console.error(errorSummary(err));
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
