import { describe, expect, it } from "vitest";
import { hasUnindexed, INDEX_PENDING_WINDOW_MS, indexStatus } from "./index-status";

const SAVED = new Date("2026-12-10T10:00:00.000Z");
const at = (ms: number): Date => new Date(SAVED.getTime() + ms);

describe("indexStatus", () => {
  it("is indexed when the indexed version is the current version", () => {
    const row = { updatedAt: SAVED, indexedVersion: new Date(SAVED), indexFailedAt: null };
    expect(indexStatus(row, at(INDEX_PENDING_WINDOW_MS * 10))).toBe("indexed");
  });

  it("prefers indexed over an older or newer failure mark", () => {
    const row = { updatedAt: SAVED, indexedVersion: new Date(SAVED), indexFailedAt: at(1000) };
    expect(indexStatus(row, at(2000))).toBe("indexed");
  });

  it("is pending right after a save", () => {
    const row = { updatedAt: SAVED, indexedVersion: at(-60_000), indexFailedAt: null };
    expect(indexStatus(row, at(1000))).toBe("pending");
  });

  it("is failed when indexing failed after this version was saved", () => {
    const row = { updatedAt: SAVED, indexedVersion: at(-60_000), indexFailedAt: at(500) };
    expect(indexStatus(row, at(1000))).toBe("failed");
  });

  it("ignores a failure from before the current version", () => {
    const row = { updatedAt: SAVED, indexedVersion: null, indexFailedAt: at(-500) };
    expect(indexStatus(row, at(1000))).toBe("pending");
  });

  it("turns pending into failed once the window has passed", () => {
    const row = { updatedAt: SAVED, indexedVersion: null, indexFailedAt: null };
    expect(indexStatus(row, at(INDEX_PENDING_WINDOW_MS - 1))).toBe("pending");
    expect(indexStatus(row, at(INDEX_PENDING_WINDOW_MS))).toBe("failed");
  });
});

describe("hasUnindexed", () => {
  const indexed = { updatedAt: SAVED, indexedVersion: new Date(SAVED), indexFailedAt: null };
  const pending = { updatedAt: SAVED, indexedVersion: null, indexFailedAt: null };
  const failed = { updatedAt: SAVED, indexedVersion: null, indexFailedAt: at(1) };

  it("is false when there are no rows", () => {
    expect(hasUnindexed([], at(1000))).toBe(false);
  });

  it("is false when every row is indexed", () => {
    expect(hasUnindexed([indexed, indexed], at(1000))).toBe(false);
  });

  it.each([
    ["pending", pending],
    ["failed", failed],
  ])("is true when one row is %s", (_name, row) => {
    expect(hasUnindexed([indexed, row], at(1000))).toBe(true);
  });
});
