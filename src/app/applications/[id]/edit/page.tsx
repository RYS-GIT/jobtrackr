import { notFound } from "next/navigation";
import { Suspense } from "react";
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
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-semibold">Edit application</h1>
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>
        <EditApplication params={params} />
      </Suspense>
    </main>
  );
}
