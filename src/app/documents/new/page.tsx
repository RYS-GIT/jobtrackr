import { createDocument } from "../actions";
import { DocumentForm } from "../document-form";

export default function NewDocumentPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-semibold">New document</h1>
      <DocumentForm action={createDocument} submitLabel="Save document" />
    </main>
  );
}
