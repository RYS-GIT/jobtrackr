import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Page, PageHeader } from "@/components/ui/page";
import {
  countByStatus,
  FOLLOW_UP_AFTER_DAYS,
  followUpWhere,
  RECENT_DAYS,
  recentWhere,
} from "@/lib/applications";
import { db } from "@/lib/db";
import { applicationStatusSchema } from "@/lib/schemas";

const FOLLOW_UP_LIST_LIMIT = 5;

function StatCard({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <Card className={`p-5 ${highlight ? "border-on-warning-soft/40 bg-warning-soft!" : ""}`}>
      <p className={`text-sm ${highlight ? "text-on-warning-soft" : "text-muted"}`}>{label}</p>
      <p className={`mt-1 text-3xl font-semibold tabular-nums ${highlight ? "text-on-warning-soft" : ""}`}>
        {value}
      </p>
    </Card>
  );
}

async function DashboardContent() {
  // Render per request so "today" is current, not the build date.
  await connection();
  const today = new Date();

  const [grouped, recentCount, followUpCount, followUps] = await Promise.all([
    db.application.groupBy({ by: ["status"], _count: { _all: true } }),
    db.application.count({ where: recentWhere(today) }),
    db.application.count({ where: followUpWhere(today) }),
    db.application.findMany({
      where: followUpWhere(today),
      orderBy: [{ appliedOn: "asc" }, { createdAt: "asc" }],
      take: FOLLOW_UP_LIST_LIMIT,
      select: { id: true, company: true, role: true, appliedOn: true },
    }),
  ]);

  const counts = countByStatus(grouped.map((row) => ({ status: row.status, count: row._count._all })));
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return (
    <div className="flex flex-col gap-8">
      <section className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Total" value={total} />
        <StatCard label={`Applied in last ${RECENT_DAYS} days`} value={recentCount} />
        <StatCard label="Follow-ups due" value={followUpCount} highlight={followUpCount > 0} />
      </section>

      <section>
        <h2 className="mb-3 text-base font-semibold">By status</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {applicationStatusSchema.options.map((status) => (
            <li key={status}>
              <Link href={`/applications?status=${status}`} className="group block rounded-card">
                <Card className="flex flex-col items-start gap-3 p-4 group-hover:border-accent">
                  <StatusBadge status={status} />
                  <span className="text-2xl font-semibold tabular-nums">{counts[status]}</span>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-base font-semibold">
          Needs follow-up <span className="font-normal text-muted tabular-nums">({followUpCount})</span>
        </h2>
        {followUps.length === 0 ? (
          <EmptyState>
            Nothing to follow up. Applications are flagged {FOLLOW_UP_AFTER_DAYS} days after applying.
          </EmptyState>
        ) : (
          <Card>
            <ul className="divide-y divide-line text-sm">
              {followUps.map((application) => (
                <li
                  key={application.id}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3"
                >
                  <span className="flex items-center gap-3">
                    <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-on-warning-soft" />
                    <span>
                      <span className="font-medium">{application.company}</span> – {application.role}
                    </span>
                  </span>
                  <span className="ml-auto flex items-center gap-4">
                    <span className="tabular-nums text-muted">
                      {application.appliedOn.toISOString().slice(0, 10)}
                    </span>
                    <Link
                      href={`/applications/${application.id}/edit`}
                      className="font-medium text-accent hover:underline"
                    >
                      Edit
                    </Link>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {followUpCount > followUps.length && (
          <p className="mt-3 text-sm">
            <Link href="/applications?status=APPLIED" className="font-medium text-accent hover:underline">
              {followUpCount - followUps.length} more{" "}
              {followUpCount - followUps.length === 1 ? "needs" : "need"} follow-up, see all Applied →
            </Link>
          </p>
        )}
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Page>
      <PageHeader title="Dashboard" />
      <Suspense fallback={<p className="text-sm text-muted">Loading dashboard…</p>}>
        <DashboardContent />
      </Suspense>
    </Page>
  );
}
