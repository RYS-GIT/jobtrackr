import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = { updatedAt: Date; indexedVersion: Date | null; indexFailedAt: Date | null };

const mocks = vi.hoisted(() => ({
  apps: [] as Row[],
  docs: [] as Row[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    application: { findMany: vi.fn(async () => mocks.apps) },
    document: { findMany: vi.fn(async () => mocks.docs) },
  },
}));

import { db } from "@/lib/db";
import { anySourceNotIndexed } from "./index-coverage";

const SAVED = new Date("2026-12-10T10:00:00.000Z");
const NOW = new Date("2026-12-10T12:00:00.000Z");
const clock = (): Date => NOW;
const indexed: Row = { updatedAt: SAVED, indexedVersion: new Date(SAVED), indexFailedAt: null };
const stale: Row = { updatedAt: SAVED, indexedVersion: null, indexFailedAt: null };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.apps = [];
  mocks.docs = [];
});

describe("anySourceNotIndexed", () => {
  it("is false with no data", async () => {
    await expect(anySourceNotIndexed(clock)).resolves.toBe(false);
  });

  it("is false when every application and document is indexed", async () => {
    mocks.apps = [indexed];
    mocks.docs = [indexed];
    await expect(anySourceNotIndexed(clock)).resolves.toBe(false);
  });

  it.each([
    ["an application", () => (mocks.apps = [indexed, stale])],
    ["a document", () => (mocks.docs = [stale])],
  ])("is true when %s is not indexed", async (_name, seed) => {
    seed();
    await expect(anySourceNotIndexed(clock)).resolves.toBe(true);
  });

  it("selects only the status fields", async () => {
    await anySourceNotIndexed(clock);
    const select = { updatedAt: true, indexedVersion: true, indexFailedAt: true };
    expect(db.application.findMany).toHaveBeenCalledWith({ select });
    expect(db.document.findMany).toHaveBeenCalledWith({ select });
  });
});
