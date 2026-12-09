import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/lib/db";
import { DeleteButton } from "./delete-button";

async function ApplicationList() {
  const applications = await db.application.findMany({
    orderBy: [{ appliedOn: "desc" }, { createdAt: "desc" }],
    select: { id: true, company: true, role: true, status: true, appliedOn: true },
  });

  if (applications.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
        No applications yet.{" "}
        <Link href="/applications/new" className="font-medium underline">
          Add your first one
        </Link>
        .
      </p>
    );
  }

  return (
    <table className="w-full text-left text-sm">
      <thead className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
        <tr>
          <th className="py-2 font-medium">Company</th>
          <th className="py-2 font-medium">Role</th>
          <th className="py-2 font-medium">Status</th>
          <th className="py-2 font-medium">Applied</th>
          <th className="py-2" />
        </tr>
      </thead>
      <tbody>
        {applications.map((application) => (
          <tr key={application.id} className="border-b border-zinc-100 dark:border-zinc-900">
            <td className="py-2 font-medium">{application.company}</td>
            <td className="py-2">{application.role}</td>
            <td className="py-2">
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
                {application.status.charAt(0) + application.status.slice(1).toLowerCase()}
              </span>
            </td>
            <td className="py-2 tabular-nums">
              {application.appliedOn.toISOString().slice(0, 10)}
            </td>
            <td className="py-2">
              <div className="flex justify-end gap-3">
                <Link
                  href={`/applications/${application.id}/edit`}
                  className="text-sm hover:underline"
                >
                  Edit
                </Link>
                <DeleteButton
                  id={application.id}
                  label={`${application.company} – ${application.role}`}
                />
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function ApplicationsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Applications</h1>
        <Link
          href="/applications/new"
          className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background"
        >
          New application
        </Link>
      </div>
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading applications…</p>}>
        <ApplicationList />
      </Suspense>
    </main>
  );
}
