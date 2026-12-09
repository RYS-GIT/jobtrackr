import { describe, expect, it } from "vitest";
import {
  buildApplicationWhere,
  countByStatus,
  daysBetweenUtc,
  followUpWhere,
  formatStatus,
  needsFollowUp,
  recentWhere,
} from "./applications";

const today = new Date("2026-12-09T15:30:00Z");

function utcDay(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

describe("daysBetweenUtc", () => {
  it("counts whole UTC days and ignores the time of day", () => {
    expect(daysBetweenUtc(utcDay("2026-12-09"), today)).toBe(0);
    expect(daysBetweenUtc(utcDay("2026-12-02"), today)).toBe(7);
  });

  it("is negative for a future date", () => {
    expect(daysBetweenUtc(utcDay("2026-12-10"), today)).toBe(-1);
  });
});

describe("needsFollowUp", () => {
  it("flags APPLIED at exactly 7 days", () => {
    expect(needsFollowUp({ status: "APPLIED", appliedOn: utcDay("2026-12-02") }, today)).toBe(true);
  });

  it("does not flag APPLIED at 6 days", () => {
    expect(needsFollowUp({ status: "APPLIED", appliedOn: utcDay("2026-12-03") }, today)).toBe(
      false,
    );
  });

  it("flags APPLIED at 30 days", () => {
    expect(needsFollowUp({ status: "APPLIED", appliedOn: utcDay("2026-11-09") }, today)).toBe(true);
  });

  it.each(["WISHLIST", "INTERVIEW", "OFFER", "REJECTED"] as const)(
    "does not flag %s, however old",
    (status) => {
      expect(needsFollowUp({ status, appliedOn: utcDay("2026-11-09") }, today)).toBe(false);
    },
  );

  it("works across a month boundary", () => {
    const earlyMonth = new Date("2026-12-03T08:00:00Z");
    expect(needsFollowUp({ status: "APPLIED", appliedOn: utcDay("2026-11-26") }, earlyMonth)).toBe(
      true,
    );
    expect(needsFollowUp({ status: "APPLIED", appliedOn: utcDay("2026-11-27") }, earlyMonth)).toBe(
      false,
    );
  });

  describe("time of day is ignored", () => {
    it("flags at 7 days when today is late in the UTC day", () => {
      const lateToday = new Date("2026-12-09T23:59:59Z");
      expect(needsFollowUp({ status: "APPLIED", appliedOn: utcDay("2026-12-02") }, lateToday)).toBe(
        true,
      );
    });

    it("does not flag at 6 days when today is late in the UTC day", () => {
      const lateToday = new Date("2026-12-09T23:59:59Z");
      expect(needsFollowUp({ status: "APPLIED", appliedOn: utcDay("2026-12-03") }, lateToday)).toBe(
        false,
      );
    });

    it("flags at 7 days when today is at the very start of the UTC day", () => {
      const earlyToday = new Date("2026-12-09T00:00:00Z");
      expect(needsFollowUp({ status: "APPLIED", appliedOn: utcDay("2026-12-02") }, earlyToday)).toBe(
        true,
      );
    });

    it("does not flag at 6 days when today is at the very start of the UTC day", () => {
      const earlyToday = new Date("2026-12-09T00:00:00Z");
      expect(needsFollowUp({ status: "APPLIED", appliedOn: utcDay("2026-12-03") }, earlyToday)).toBe(
        false,
      );
    });

    it("counts only the calendar day when appliedOn has a non-midnight time", () => {
      const noonApplied = new Date("2026-12-02T12:00:00Z");
      expect(needsFollowUp({ status: "APPLIED", appliedOn: noonApplied }, today)).toBe(true);

      const lateApplied = new Date("2026-12-03T23:59:59Z");
      expect(needsFollowUp({ status: "APPLIED", appliedOn: lateApplied }, today)).toBe(false);
    });
  });

  it.each(["WISHLIST", "INTERVIEW", "OFFER", "REJECTED"] as const)(
    "does not flag %s at exactly 7 days",
    (status) => {
      expect(needsFollowUp({ status, appliedOn: utcDay("2026-12-02") }, today)).toBe(false);
    },
  );

  describe("invalid dates", () => {
    it("returns false when appliedOn is an invalid Date", () => {
      expect(needsFollowUp({ status: "APPLIED", appliedOn: new Date("invalid") }, today)).toBe(
        false,
      );
    });

    it("returns false when today is an invalid Date", () => {
      expect(
        needsFollowUp({ status: "APPLIED", appliedOn: utcDay("2026-11-01") }, new Date("invalid")),
      ).toBe(false);
    });
  });

  describe("future appliedOn", () => {
    it("does not flag an application dated tomorrow", () => {
      expect(needsFollowUp({ status: "APPLIED", appliedOn: utcDay("2026-12-10") }, today)).toBe(
        false,
      );
    });

    it("does not flag an application dated later today", () => {
      expect(
        needsFollowUp({ status: "APPLIED", appliedOn: new Date("2026-12-09T23:00:00Z") }, today),
      ).toBe(false);
    });
  });
});

describe("recentWhere", () => {
  it("covers today and the 6 days before, as UTC days", () => {
    expect(recentWhere(today).appliedOn).toEqual({
      gte: utcDay("2026-12-03"),
      lte: utcDay("2026-12-09"),
    });
  });

  it("leaves out WISHLIST entries, which were never applied to", () => {
    expect(recentWhere(today).status).toEqual({ not: "WISHLIST" });
  });
});

describe("followUpWhere", () => {
  it("matches APPLIED rows 7 or more days old", () => {
    expect(followUpWhere(today)).toEqual({
      status: "APPLIED",
      appliedOn: { lte: utcDay("2026-12-02") },
    });
  });

  it("uses the same boundary as needsFollowUp", () => {
    const boundary = followUpWhere(today).appliedOn;
    expect(boundary).toEqual({ lte: utcDay("2026-12-02") });
    expect(needsFollowUp({ status: "APPLIED", appliedOn: utcDay("2026-12-02") }, today)).toBe(true);
    expect(needsFollowUp({ status: "APPLIED", appliedOn: utcDay("2026-12-03") }, today)).toBe(
      false,
    );
  });
});

describe("formatStatus", () => {
  it("capitalises only the first letter", () => {
    expect(formatStatus("INTERVIEW")).toBe("Interview");
  });
});

describe("countByStatus", () => {
  it("returns every status at zero for no rows", () => {
    expect(countByStatus([])).toEqual({
      WISHLIST: 0,
      APPLIED: 0,
      INTERVIEW: 0,
      OFFER: 0,
      REJECTED: 0,
    });
  });

  it("adds up grouped counts", () => {
    expect(
      countByStatus([
        { status: "APPLIED", count: 3 },
        { status: "OFFER", count: 1 },
      ]),
    ).toEqual({ WISHLIST: 0, APPLIED: 3, INTERVIEW: 0, OFFER: 1, REJECTED: 0 });
  });
});

describe("buildApplicationWhere", () => {
  it("returns an empty filter for no filters", () => {
    expect(buildApplicationWhere({})).toEqual({});
  });

  it("filters by status", () => {
    expect(buildApplicationWhere({ status: "INTERVIEW" })).toEqual({ status: "INTERVIEW" });
  });

  it("searches company or role, ignoring case", () => {
    expect(buildApplicationWhere({ q: "acme" })).toEqual({
      OR: [
        { company: { contains: "acme", mode: "insensitive" } },
        { role: { contains: "acme", mode: "insensitive" } },
      ],
    });
  });

  it("combines status and search", () => {
    expect(buildApplicationWhere({ status: "APPLIED", q: "dev" })).toEqual({
      status: "APPLIED",
      OR: [
        { company: { contains: "dev", mode: "insensitive" } },
        { role: { contains: "dev", mode: "insensitive" } },
      ],
    });
  });
});
