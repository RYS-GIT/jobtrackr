import Link from "next/link";
import { Suspense } from "react";
import { buildApplicationWhere, formatStatus, needsFollowUp } from "@/lib/applications";
import { db } from "@/lib/db";
import { indexStatus } from "@/lib/index-status";
import { applicationFiltersSchema, applicationStatusSchema, type ApplicationFilters } from "@/lib/schemas";
import { IndexStatusBadge } from "../index-status-badge";
import { DeleteButton } from "./delete-button";

type SearchParams = PageProps<"/applications">["searchParams"];

function FilterForm({ filters }: { filters: ApplicationFilters }) {
  const isFiltered = Boolean(filters.status || filters.q);
  return (
    <form method="get" className="mb-4 flex flex-wrap items-end gap-3 text-sm">
      <label className="flex flex-col gap-1">
        <span className="text-zinc-500">Status</span>
        <select
          name="status"
          defaultValue={filters.status ?? ""}
          className="rounded-md border border-zinc-300 bg-transparent px-2 py-1.5 dark:border-zinc-700"
        >
          <option value="">All</option>
          {applicationStatusSchema.options.map((status) => (
            <option key={status} value={status}>
              {formatStatus(status)}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-1 flex-col gap-1">
        <span className="text-zinc-500">Search company or role</span>
        <input
          type="search"
          name="q"
          maxLength={100}
          defaultValue={filters.q ?? ""}
          className="rounded-md border border-zinc-300 bg-transparent px-2 py-1.5 dark:border-zinc-700"
        />
      </label>
      <button
        type="submit"
        className="rounded-md border border-zinc-300 px-3 py-1.5 font-medium dark:border-zinc-700"
      >
        Filter
      </button>
      {isFiltered && (
        <Link href="/applications" className="py-1.5 hover:underline">
          Clear
        </Link>
      )}
    </form>
  );
}

async function ApplicationList({ searchParams }: { searchParams: SearchParams }) {
  const filters = applicationFiltersSchema.parse(await searchParams);
  const isFiltered = Boolean(filters.status || filters.q);
  const applications = await db.application.findMany({
    where: buildApplicationWhere(filters),
    orderBy: [{ appliedOn: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      company: true,
      role: true,
      status: true,
      appliedOn: true,
      updatedAt: true,
      indexedVersion: true,
      indexFailedAt: true,
    },
  });
  const today = new Date();

  return (
    <>
      <FilterForm key={`${filters.status ?? ""}|${filters.q ?? ""}`} filters={filters} />
      {applications.length === 0 ? (
        <p className="rounded-md border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          {isFiltered ? (
            <>
              No applications match.{" "}
              <Link href="/applications" className="font-medium underline">
                Clear filters
              </Link>
              .
            </>
          ) : (
            <>
              No applications yet.{" "}
              <Link href="/applications/new" className="font-medium underline">
                Add your first one
              </Link>
              .
            </>
          )}
        </p>
      ) : (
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
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
                      {formatStatus(application.status)}
                    </span>
                    {needsFollowUp(application, today) && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                        Follow up
                      </span>
                    )}
                    <IndexStatusBadge status={indexStatus(application, today)} />
                  </div>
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
      )}
    </>
  );
}

export default function ApplicationsPage({ searchParams }: PageProps<"/applications">) {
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
        <ApplicationList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
