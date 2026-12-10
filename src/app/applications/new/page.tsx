import { Page, PageHeader } from "@/components/ui/page";
import { NewApplication } from "./new-application";

export default function NewApplicationPage() {
  return (
    <Page width="narrow">
      <PageHeader title="New application" />
      <NewApplication />
    </Page>
  );
}
