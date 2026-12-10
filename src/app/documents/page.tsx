import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Page, PageHeader } from "@/components/ui/page";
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
      <EmptyState>
        No documents yet.{" "}
        <Link href="/documents/new" className="font-medium text-accent underline">
          Paste your CV
        </Link>{" "}
        to get started.
      </EmptyState>
    );
  }

  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-muted">
          <tr>
            <th className="px-4 py-3 font-medium">Title</th>
            <th className="px-4 py-3 font-medium">Type</th>
            <th className="px-4 py-3 font-medium">Updated</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {documents.map((doc) => (
            <tr key={doc.id}>
              <td className="px-4 py-3 font-medium">{doc.title}</td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={doc.type === "CV" ? "accent" : "neutral"}>
                    {doc.type === "CV" ? "CV" : "Note"}
                  </Badge>
                  <IndexStatusBadge status={indexStatus(doc, now)} />
                </div>
              </td>
              <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted">
                {doc.updatedAt.toISOString().slice(0, 10)}
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center justify-end gap-3">
                  <Link
                    href={`/documents/${doc.id}/edit`}
                    className="font-medium text-accent hover:underline"
                  >
                    Edit
                  </Link>
                  <DeleteDocumentButton id={doc.id} label={doc.title} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

export default function DocumentsPage() {
  return (
    <Page>
      <PageHeader
        title="Documents"
        actions={
          <Link href="/documents/new" className={buttonClasses()}>
            New document
          </Link>
        }
      />
      <Suspense fallback={<p className="text-sm text-muted">Loading documents…</p>}>
        <DocumentList />
      </Suspense>
    </Page>
  );
}
