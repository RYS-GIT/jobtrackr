import { notFound } from "next/navigation";
import { Suspense } from "react";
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
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-semibold">Edit document</h1>
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>
        <EditDocument params={params} />
      </Suspense>
    </main>
  );
}
