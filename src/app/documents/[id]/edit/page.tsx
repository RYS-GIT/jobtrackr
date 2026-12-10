import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { Page, PageHeader } from "@/components/ui/page";
import { db } from "@/lib/db";
import { documentIdSchema } from "@/lib/schemas";
import { updateDocument } from "../../actions";
import { DocumentForm } from "../../document-form";

async function EditDocument({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsedId = documentIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const doc = await db.document.findUnique({ where: { id: parsedId.data } });
  if (!doc) notFound();

  return (
    // Uncontrolled inputs ignore new defaultValues: remount whenever the saved record changes.
    <DocumentForm
      key={doc.updatedAt.toISOString()}
      action={updateDocument.bind(null, doc.id)}
      submitLabel="Save changes"
      defaultValues={{ title: doc.title, type: doc.type, content: doc.content }}
    />
  );
}

export default function EditDocumentPage({ params }: PageProps<"/documents/[id]/edit">) {
  return (
    <Page width="narrow">
      <PageHeader title="Edit document" />
      <Card className="p-5">
        <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
          <EditDocument params={params} />
        </Suspense>
      </Card>
    </Page>
  );
}
