import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = { document: { deleteMany: vi.fn(async () => ({ count: 1 })) } };
  return {
    tx,
    db: {
      document: {
        create: vi.fn(async () => ({ id: "cdoc0000000000000000000000" })),
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
      $transaction: vi.fn(async <T>(fn: (t: typeof tx) => Promise<T>): Promise<T> => fn(tx)),
    },
    afterCallbacks: [] as Array<() => unknown>,
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => mocks.afterCallbacks.push(fn) }));
vi.mock("@/lib/rag/ingest", () => ({
  deleteSourceChunks: vi.fn(async () => {}),
  ingestDocument: vi.fn(async () => {}),
}));

import { redirect } from "next/navigation";
import { deleteSourceChunks, ingestDocument } from "@/lib/rag/ingest";
import { createDocument, deleteDocument, updateDocument } from "./actions";

const ID = "cabc0000000000000000000000";

function form(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

async function runAfter(): Promise<void> {
  for (const fn of mocks.afterCallbacks.splice(0)) await fn();
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.afterCallbacks.length = 0;
});

describe("createDocument", () => {
  it("saves trimmed input, redirects, then ingests the new id", async () => {
    await createDocument({}, form({ title: "  My CV ", type: "CV", content: " Go, Postgres " }));
    expect(mocks.db.document.create).toHaveBeenCalledWith({
      data: { title: "My CV", type: "CV", content: "Go, Postgres" },
      select: { id: true },
    });
    expect(redirect).toHaveBeenCalledWith("/documents");
    expect(ingestDocument).not.toHaveBeenCalled();
    await runAfter();
    expect(ingestDocument).toHaveBeenCalledWith("cdoc0000000000000000000000");
  });

  it.each([
    [{ title: "", type: "CV", content: "x" }, "title"],
    [{ title: "T", type: "CV", content: "   " }, "content"],
    [{ title: "T", type: "RESUME", content: "x" }, "type"],
  ] as const)("rejects %j without saving or ingesting", async (values, field) => {
    const state = await createDocument({}, form(values));
    expect(state.errors?.[field]).toBeDefined();
    expect(mocks.db.document.create).not.toHaveBeenCalled();
    expect(mocks.afterCallbacks).toHaveLength(0);
  });

  it("defaults the type to NOTE", async () => {
    await createDocument({}, form({ title: "T", content: "x" }));
    expect(mocks.db.document.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ type: "NOTE" }) }),
    );
  });
});

describe("updateDocument", () => {
  it("updates and ingests by id", async () => {
    await updateDocument(ID, {}, form({ title: "T", type: "NOTE", content: "x" }));
    expect(mocks.db.document.updateMany).toHaveBeenCalledWith({
      where: { id: ID },
      data: { title: "T", type: "NOTE", content: "x" },
    });
    await runAfter();
    expect(ingestDocument).toHaveBeenCalledWith(ID);
  });

  it("reports a missing document and does not ingest", async () => {
    mocks.db.document.updateMany.mockResolvedValueOnce({ count: 0 });
    const state = await updateDocument(ID, {}, form({ title: "T", content: "x" }));
    expect(state.message).toBe("Document not found");
    expect(mocks.afterCallbacks).toHaveLength(0);
  });

  it("rejects an invalid id", async () => {
    const state = await updateDocument("bad id", {}, form({ title: "T", content: "x" }));
    expect(state.message).toBe("Invalid document id");
    expect(mocks.db.document.updateMany).not.toHaveBeenCalled();
  });
});

describe("deleteDocument", () => {
  it("deletes the document and its chunks in one transaction", async () => {
    await deleteDocument(ID);
    expect(mocks.tx.document.deleteMany).toHaveBeenCalledWith({ where: { id: ID } });
    expect(deleteSourceChunks).toHaveBeenCalledWith(mocks.tx, "DOCUMENT", ID);
  });

  it("ignores an invalid id", async () => {
    await deleteDocument("bad id");
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
});

describe("database failures", () => {
  const DB_ERROR = new Error("connect ECONNREFUSED 127.0.0.1:5432 secret-cv");

  it.each([
    ["create", () => createDocument({}, form({ title: "T", content: "x" })), "create"],
    ["update", () => updateDocument(ID, {}, form({ title: "T", content: "x" })), "updateMany"],
  ] as const)("returns a generic message when %s fails", async (_name, run, method) => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.db.document[method].mockRejectedValueOnce(DB_ERROR);
    const state = await run();
    expect(state).toEqual({ message: "Couldn't save. Try again." });
    expect(redirect).not.toHaveBeenCalled();
    expect(mocks.afterCallbacks).toHaveLength(0);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();
  });

  it("throws a generic error when delete fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.db.$transaction.mockRejectedValueOnce(DB_ERROR);
    await expect(deleteDocument(ID)).rejects.toThrow(/^Couldn't delete\. Try again\.$/);
    errorSpy.mockRestore();
  });
});
