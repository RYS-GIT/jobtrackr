import "server-only";
import { db } from "@/lib/db";
import { hasUnindexed } from "@/lib/index-status";

const STATUS_FIELDS = { updatedAt: true, indexedVersion: true, indexFailedAt: true } as const;

/**
 * True when any application or document is not indexed at its latest version (same rule as the list
 * badges). The clock is read after the queries, as Next requires for dynamic data under cacheComponents.
 */
export async function anySourceNotIndexed(clock: () => Date = () => new Date()): Promise<boolean> {
  const [apps, docs] = await Promise.all([
    db.application.findMany({ select: STATUS_FIELDS }),
    db.document.findMany({ select: STATUS_FIELDS }),
  ]);
  return hasUnindexed([...apps, ...docs], clock());
}
