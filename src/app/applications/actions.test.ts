import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = { application: { deleteMany: vi.fn(async () => ({ count: 1 })) } };
  return {
    tx,
    db: {
      application: {
        create: vi.fn(async () => ({ id: "cnew0000000000000000000000" })),
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
      $transaction: vi.fn(async <T>(fn: (t: typeof tx) => Promise<T>): Promise<T> => fn(tx)),
    },
    afterCallbacks: [] as Array<() => unknown>,
  };
});

vi.mock("@/lib/ai/llm");
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => mocks.afterCallbacks.push(fn) }));
vi.mock("@/lib/rag/ingest", () => ({
  APPLICATION_SOURCE_TYPES: ["APPLICATION_JD", "APPLICATION_NOTES"],
  deleteSourceChunks: vi.fn(async () => {}),
  ingestApplication: vi.fn(async () => {}),
}));

import { redirect } from "next/navigation";
import { completeJson } from "@/lib/ai/llm";
import { mockLlm } from "@/lib/ai/__mocks__/llm";
import { deleteSourceChunks, ingestApplication } from "@/lib/rag/ingest";
import {
  createApplication,
  deleteApplication,
  parseJobDescriptionAction,
  updateApplication,
} from "./actions";

const JD = "Acme GmbH is hiring a Senior Backend Engineer in Berlin. Must know Go and Postgres.";
const ID = "cabc0000000000000000000000";

function form(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

/** Runs the queued after() callbacks, as Next does once the response is sent. */
async function runAfter(): Promise<void> {
  for (const fn of mocks.afterCallbacks.splice(0)) await fn();
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.afterCallbacks.length = 0;
});

describe("parseJobDescriptionAction", () => {
  it("delegates to the parser and returns its result", async () => {
    const data = {
      company: "Acme GmbH",
      role: "Senior Backend Engineer",
      location: "Berlin",
      seniority: "Senior",
      requiredSkills: ["Go"],
      niceToHaveSkills: [],
    };
    mockLlm.queueJson(data);
    await expect(parseJobDescriptionAction(JD)).resolves.toEqual({ ok: true, data });
  });

  it.each([42, null, undefined, { text: JD }, ["x"]])(
    "rejects non-string input %j without calling the model",
    async (input) => {
      const result = await parseJobDescriptionAction(input);
      expect(result.ok).toBe(false);
      expect(completeJson).not.toHaveBeenCalled();
    },
  );
});

describe("RAG ingest wiring", () => {
  it("creates, redirects, and ingests the new id only after the response", async () => {
    await createApplication({}, form({ company: "Acme", role: "Dev", jdText: JD }));
    expect(redirect).toHaveBeenCalledWith("/applications");
    expect(ingestApplication).not.toHaveBeenCalled();
    await runAfter();
    expect(ingestApplication).toHaveBeenCalledWith("cnew0000000000000000000000");
  });

  it("ingests by id after an update", async () => {
    await updateApplication(ID, {}, form({ company: "Acme", role: "Dev" }));
    await runAfter();
    expect(ingestApplication).toHaveBeenCalledWith(ID);
  });

  it("does not ingest when the update matched no row", async () => {
    mocks.db.application.updateMany.mockResolvedValueOnce({ count: 0 });
    const state = await updateApplication(ID, {}, form({ company: "Acme", role: "Dev" }));
    expect(state.message).toBe("Application not found");
    expect(mocks.afterCallbacks).toHaveLength(0);
  });

  it("does not save or ingest invalid input", async () => {
    const state = await createApplication({}, form({ company: "", role: "Dev" }));
    expect(state.errors?.company).toBeDefined();
    expect(mocks.db.application.create).not.toHaveBeenCalled();
    expect(mocks.afterCallbacks).toHaveLength(0);
  });

  it("deletes the application and its chunks in one transaction", async () => {
    await deleteApplication(ID);
    expect(mocks.db.$transaction).toHaveBeenCalledTimes(1);
    expect(mocks.tx.application.deleteMany).toHaveBeenCalledWith({ where: { id: ID } });
    expect(deleteSourceChunks).toHaveBeenCalledWith(mocks.tx, ["APPLICATION_JD", "APPLICATION_NOTES"], ID);
  });

  it("ignores an invalid id on delete", async () => {
    await deleteApplication("not-a-cuid!");
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
});

describe("database failures", () => {
  const DB_ERROR = new Error("connect ECONNREFUSED 127.0.0.1:5432 secret-notes");

  it.each([
    ["create", () => createApplication({}, form({ company: "Acme", role: "Dev" })), "create"],
    ["update", () => updateApplication(ID, {}, form({ company: "Acme", role: "Dev" })), "updateMany"],
  ] as const)("returns a generic message when %s fails", async (_name, run, method) => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.db.application[method].mockRejectedValueOnce(DB_ERROR);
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
    await expect(deleteApplication(ID)).rejects.toThrow(/^Couldn't delete\. Try again\.$/);
    errorSpy.mockRestore();
  });
});
