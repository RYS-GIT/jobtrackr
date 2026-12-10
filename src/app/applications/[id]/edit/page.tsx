import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { Page, PageHeader } from "@/components/ui/page";
import { db } from "@/lib/db";
import { applicationIdSchema } from "@/lib/schemas";
import { updateApplication } from "../../actions";
import { ApplicationForm } from "../../application-form";

async function EditApplication({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsedId = applicationIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const application = await db.application.findUnique({ where: { id: parsedId.data } });
  if (!application) notFound();

  return (
    // Next keeps visited pages mounted (Activity), and uncontrolled inputs ignore new
    // defaultValues — remount the form whenever the saved record changes.
    <ApplicationForm
      key={application.updatedAt.toISOString()}
      action={updateApplication.bind(null, application.id)}
      submitLabel="Save changes"
      defaultValues={{
        company: application.company,
        role: application.role,
        url: application.url ?? "",
        appliedOn: application.appliedOn.toISOString().slice(0, 10),
        status: application.status,
        jdText: application.jdText ?? "",
        notes: application.notes ?? "",
      }}
    />
  );
}

export default function EditApplicationPage({ params }: PageProps<"/applications/[id]/edit">) {
  return (
    <Page width="narrow">
      <PageHeader title="Edit application" />
      <Card className="p-5">
        <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
          <EditApplication params={params} />
        </Suspense>
      </Card>
    </Page>
  );
}
