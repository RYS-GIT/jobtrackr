export type IndexStatus = "indexed" | "pending" | "failed";

export type IndexStatusFields = {
  updatedAt: Date;
  /** The `updatedAt` of the last version that was indexed successfully. */
  indexedVersion: Date | null;
  /** When indexing last failed (UTC, like every Prisma DateTime). */
  indexFailedAt: Date | null;
};

/** How long after a save the row counts as still indexing before it is reported as not indexed. */
export const INDEX_PENDING_WINDOW_MS = 5 * 60_000;

/**
 * Indexing runs after the response (`after()`), so a just-saved row is briefly "pending".
 * A row that is still not indexed after the window is "failed": a server restart can drop the
 * background run, and rows created before index tracking have no status at all.
 */
export function indexStatus(row: IndexStatusFields, now: Date): IndexStatus {
  const version = row.updatedAt.getTime();
  if (row.indexedVersion?.getTime() === version) return "indexed";
  // Compares a DB-clock time (indexFailedAt) with an app-clock time (updatedAt): fine while both run on one machine.
  if (row.indexFailedAt && row.indexFailedAt.getTime() >= version) return "failed";
  return now.getTime() - version < INDEX_PENDING_WINDOW_MS ? "pending" : "failed";
}

/** True when search cannot see the latest version of at least one row (pending or failed). */
export function hasUnindexed(rows: readonly IndexStatusFields[], now: Date): boolean {
  return rows.some((row) => indexStatus(row, now) !== "indexed");
}
