import Link from "next/link";
import { Suspense } from "react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/field";
import { Page, PageHeader } from "@/components/ui/page";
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
    <Card className="mb-4 p-4">
      <form method="get" className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex w-full flex-col gap-1 sm:w-44">
          <span className="text-muted">Status</span>
          <Select name="status" defaultValue={filters.status ?? ""}>
            <option value="">All</option>
            {applicationStatusSchema.options.map((status) => (
              <option key={status} value={status}>
                {formatStatus(status)}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex min-w-48 flex-1 flex-col gap-1">
          <span className="text-muted">Search company or role</span>
          <Input type="search" name="q" maxLength={100} defaultValue={filters.q ?? ""} />
        </label>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
        {isFiltered && (
          <Link href="/applications" className="py-2 font-medium text-accent hover:underline">
            Clear
          </Link>
        )}
      </form>
    </Card>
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
        <EmptyState>
          {isFiltered ? (
            <>
              No applications match.{" "}
              <Link href="/applications" className="font-medium text-accent underline">
                Clear filters
              </Link>
              .
            </>
          ) : (
            <>
              No applications yet.{" "}
              <Link href="/applications/new" className="font-medium text-accent underline">
                Add your first one
              </Link>
              .
            </>
          )}
        </EmptyState>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Company</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Applied</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {applications.map((application) => (
                <tr key={application.id}>
                  <td className="px-4 py-3 font-medium">{application.company}</td>
                  <td className="px-4 py-3">{application.role}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={application.status} />
                      {needsFollowUp(application, today) && (
                        <Badge tone="warning" className="border border-current">
                          <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                          Follow up
                        </Badge>
                      )}
                      <IndexStatusBadge status={indexStatus(application, today)} />
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted">
                    {application.appliedOn.toISOString().slice(0, 10)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-3">
                      <Link
                        href={`/applications/${application.id}/edit`}
                        className="font-medium text-accent hover:underline"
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
        </Card>
      )}
    </>
  );
}

export default function ApplicationsPage({ searchParams }: PageProps<"/applications">) {
  return (
    <Page>
      <PageHeader
        title="Applications"
        actions={
          <Link href="/applications/new" className={buttonClasses()}>
            New application
          </Link>
        }
      />
      <Suspense fallback={<p className="text-sm text-muted">Loading applications…</p>}>
        <ApplicationList searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}
