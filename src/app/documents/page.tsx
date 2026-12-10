import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/lib/db";
import { indexStatus } from "@/lib/index-status";
import { IndexStatusBadge } from "../index-status-badge";
import { DeleteDocumentButton } from "./delete-button";

async function DocumentList() {
  const documents = await db.document.findMany({
    orderBy: [{ type: "asc" }, { updatedAt: "desc" }],
    select: { id: true, title: true, type: true, updatedAt: true, indexedVersion: true, indexFailedAt: true },
  });
  const now = new Date();

  if (documents.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
        No documents yet.{" "}
        <Link href="/documents/new" className="font-medium underline">
          Paste your CV
        </Link>{" "}
        to get started.
      </p>
    );
  }

  return (
    <table className="w-full text-left text-sm">
      <thead className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
        <tr>
          <th className="py-2 font-medium">Title</th>
          <th className="py-2 font-medium">Type</th>
          <th className="py-2 font-medium">Updated</th>
          <th className="py-2" />
        </tr>
      </thead>
      <tbody>
        {documents.map((doc) => (
          <tr key={doc.id} className="border-b border-zinc-100 dark:border-zinc-900">
            <td className="py-2 font-medium">{doc.title}</td>
            <td className="py-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
                  {doc.type === "CV" ? "CV" : "Note"}
                </span>
                <IndexStatusBadge status={indexStatus(doc, now)} />
              </div>
            </td>
            <td className="py-2 tabular-nums">{doc.updatedAt.toISOString().slice(0, 10)}</td>
            <td className="py-2">
              <div className="flex justify-end gap-3">
                <Link href={`/documents/${doc.id}/edit`} className="text-sm hover:underline">
                  Edit
                </Link>
                <DeleteDocumentButton id={doc.id} label={doc.title} />
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function DocumentsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Documents</h1>
        <Link
          href="/documents/new"
          className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background"
        >
          New document
        </Link>
      </div>
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading documents…</p>}>
        <DocumentList />
      </Suspense>
    </main>
  );
}
