import { Suspense } from "react";
import { Page, PageHeader } from "@/components/ui/page";
import { AskForm } from "./ask-form";
import { IndexWarning } from "./index-warning";

export default function AskPage() {
  return (
    <Page width="narrow">
      <PageHeader
        title="Ask"
        description="Ask about your CV, job descriptions and notes. Answers come only from your own data, with numbered sources."
      />
      {/* Reads the database; streamed so the form renders immediately. */}
      <Suspense fallback={null}>
        <IndexWarning />
      </Suspense>
      <AskForm />
    </Page>
  );
}
