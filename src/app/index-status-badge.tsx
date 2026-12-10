import type { IndexStatus } from "@/lib/index-status";

const BADGE = "rounded-full px-2 py-0.5 text-xs";

/** Shows when search (/ask) cannot see the latest version of a row. Renders nothing when indexed. */
export function IndexStatusBadge({ status }: { status: IndexStatus }) {
  if (status === "pending") {
    return (
      <span className={`${BADGE} bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400`}>
        Indexing…
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span
        title="Search may be out of date. Save again or run npm run rag:reindex."
        className={`${BADGE} bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200`}
      >
        Not indexed
      </span>
    );
  }
  return null;
}
