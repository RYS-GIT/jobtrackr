import type { Prisma } from "@/generated/prisma/client";
import {
  applicationStatusSchema,
  type ApplicationFilters,
  type ApplicationStatus,
} from "./schemas";

// Pure helpers. Dates are compared as UTC calendar days, matching how
// `appliedOn` (@db.Date) is stored. Callers pass `today`; nothing here reads the clock.

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const FOLLOW_UP_AFTER_DAYS = 7;
export const RECENT_DAYS = 7;

function utcDayNumber(date: Date): number {
  return Math.floor(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / MS_PER_DAY,
  );
}

/** Whole UTC days from `from` to `to`; negative when `from` is later. */
export function daysBetweenUtc(from: Date, to: Date): number {
  return utcDayNumber(to) - utcDayNumber(from);
}

/** Start of the UTC day `days` before `today`. */
export function utcDaysAgo(today: Date, days: number): Date {
  return new Date((utcDayNumber(today) - days) * MS_PER_DAY);
}

/** "INTERVIEW" → "Interview" */
export function formatStatus(status: ApplicationStatus): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export function needsFollowUp(
  application: { status: ApplicationStatus; appliedOn: Date },
  today: Date,
): boolean {
  return (
    application.status === "APPLIED" &&
    daysBetweenUtc(application.appliedOn, today) >= FOLLOW_UP_AFTER_DAYS
  );
}

/** Applications applied today or in the `RECENT_DAYS - 1` days before. */
export function recentWhere(today: Date) {
  return {
    // WISHLIST rows get a default `appliedOn` but were never applied to.
    status: { not: "WISHLIST" },
    appliedOn: { gte: utcDaysAgo(today, RECENT_DAYS - 1), lte: utcDaysAgo(today, 0) },
  } satisfies Prisma.ApplicationWhereInput;
}

/** Database version of `needsFollowUp`: APPLIED and 7 or more UTC days old. */
export function followUpWhere(today: Date) {
  return {
    status: "APPLIED",
    appliedOn: { lte: utcDaysAgo(today, FOLLOW_UP_AFTER_DAYS) },
  } satisfies Prisma.ApplicationWhereInput;
}

export function countByStatus(
  rows: ReadonlyArray<{ status: ApplicationStatus; count: number }>,
): Record<ApplicationStatus, number> {
  const counts = Object.fromEntries(
    applicationStatusSchema.options.map((status) => [status, 0]),
  ) as Record<ApplicationStatus, number>;
  for (const row of rows) {
    counts[row.status] += row.count;
  }
  return counts;
}

export function buildApplicationWhere(filters: ApplicationFilters): Prisma.ApplicationWhereInput {
  const where: Prisma.ApplicationWhereInput = {};
  if (filters.status) {
    where.status = filters.status;
  }
  if (filters.q) {
    where.OR = [
      { company: { contains: filters.q, mode: "insensitive" } },
      { role: { contains: filters.q, mode: "insensitive" } },
    ];
  }
  return where;
}
