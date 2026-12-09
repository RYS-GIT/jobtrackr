import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  countByStatus,
  FOLLOW_UP_AFTER_DAYS,
  followUpWhere,
  formatStatus,
  RECENT_DAYS,
  recentWhere,
} from "@/lib/applications";
import { db } from "@/lib/db";
import { applicationStatusSchema } from "@/lib/schemas";

const FOLLOW_UP_LIST_LIMIT = 5;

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
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-md border border-zinc-200 p-4 dark:border-zinc-800">
          <p className="text-sm text-zinc-500">Total</p>
          <p className="text-2xl font-semibold tabular-nums">{total}</p>
        </div>
        <div className="rounded-md border border-zinc-200 p-4 dark:border-zinc-800">
          <p className="text-sm text-zinc-500">Applied in last {RECENT_DAYS} days</p>
          <p className="text-2xl font-semibold tabular-nums">{recentCount}</p>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">By status</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {applicationStatusSchema.options.map((status) => (
            <li key={status}>
              <Link
                href={`/applications?status=${status}`}
                className="block rounded-md border border-zinc-200 p-3 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
              >
                <span className="block text-sm text-zinc-500">{formatStatus(status)}</span>
                <span className="text-xl font-semibold tabular-nums">{counts[status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">
          Needs follow-up <span className="font-normal text-zinc-500 tabular-nums">({followUpCount})</span>
        </h2>
        {followUps.length === 0 ? (
          <p className="text-sm text-zinc-500">
            Nothing to follow up. Applications are flagged {FOLLOW_UP_AFTER_DAYS} days after
            applying.
          </p>
        ) : (
          <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-900">
            {followUps.map((application) => (
              <li key={application.id} className="flex items-center justify-between py-2">
                <span>
                  <span className="font-medium">{application.company}</span> – {application.role}
                </span>
                <span className="flex items-center gap-3">
                  <span className="tabular-nums text-zinc-500">
                    {application.appliedOn.toISOString().slice(0, 10)}
                  </span>
                  <Link href={`/applications/${application.id}/edit`} className="hover:underline">
                    Edit
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        )}
        {followUpCount > followUps.length && (
          <p className="mt-2 text-sm">
            <Link href="/applications?status=APPLIED" className="hover:underline">
              {followUpCount - followUps.length} more{" "}
              {followUpCount - followUps.length === 1 ? "needs" : "need"} follow-up, see all
              Applied →
            </Link>
          </p>
        )}
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-semibold">Dashboard</h1>
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading dashboard…</p>}>
        <DashboardContent />
      </Suspense>
    </main>
  );
}
