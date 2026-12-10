import { anySourceNotIndexed } from "@/lib/rag/index-coverage";

export const INDEX_WARNING_TEXT =
  "Some items aren't indexed yet; answers may be out of date. Run npm run rag:reindex.";

/** One line above the form when search may be missing recent edits. Renders nothing otherwise. */
export async function IndexWarning() {
  if (!(await anySourceNotIndexed())) return null;
  return (
    <p role="status" className="mb-4 rounded-control bg-warning-soft px-3 py-2 text-sm text-on-warning-soft">
      {INDEX_WARNING_TEXT}
    </p>
  );
}
