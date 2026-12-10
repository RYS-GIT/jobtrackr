import { Card } from "@/components/ui/card";
import { Page, PageHeader } from "@/components/ui/page";
import { createDocument } from "../actions";
import { DocumentForm } from "../document-form";

export default function NewDocumentPage() {
  return (
    <Page width="narrow">
      <PageHeader title="New document" />
      <Card className="p-5">
        <DocumentForm action={createDocument} submitLabel="Save document" />
      </Card>
    </Page>
  );
}
