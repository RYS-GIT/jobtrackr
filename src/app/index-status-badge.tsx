import { Badge } from "@/components/ui/badge";
import type { IndexStatus } from "@/lib/index-status";

/** Shows when search (/ask) cannot see the latest version of a row. Renders nothing when indexed. */
export function IndexStatusBadge({ status }: { status: IndexStatus }) {
  if (status === "pending") {
    return <Badge>Indexing…</Badge>;
  }
  if (status === "failed") {
    return (
      <Badge tone="warning" title="Search may be out of date. Save again or run npm run rag:reindex.">
        Not indexed
      </Badge>
    );
  }
  return null;
}
