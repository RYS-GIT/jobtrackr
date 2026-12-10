import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type ChunkRow = {
  sourceType: string;
  sourceId: string;
  chunkIndex: number;
  content: string;
  contentHash: string;
  embedding: string;
};
type IndexFields = { indexedVersion?: Date | null; indexFailedAt?: Date | null };
type AppRow = IndexFields & {
  company: string;
  role: string;
  jdText: string | null;
  notes: string | null;
  updatedAt: Date;
};
type DocRow = IndexFields & { title: string; content: string; type: "CV" | "NOTE"; updatedAt: Date };
type SourceWhere = { sourceId: string; sourceType: string | { in: string[] } };
type RowWhere = { where: { id: string; updatedAt?: Date } };

// In-memory stand-in for the parts of Prisma that ingest.ts uses.
const fake = vi.hoisted(() => {
  const state = {
    chunks: [] as ChunkRow[],
    applications: new Map<string, AppRow>(),
    documents: new Map<string, DocRow>(),
    locks: [] as string[],
    /** Runs when a status write takes its row lock: simulates a save landing at that moment. */
    onRowLock: undefined as (() => void) | undefined,
    failStatusWrites: false,
  };
  const rowsFor = (sql: string): Map<string, { updatedAt: Date } & IndexFields> =>
    sql.includes('"Application"') ? state.applications : state.documents;
  const matches = (row: { updatedAt: Date } | undefined, updatedAt?: Date): number =>
    row && (!updatedAt || row.updatedAt.getTime() === updatedAt.getTime()) ? 1 : 0;
  const tx = {
    $executeRaw: async (strings: TemplateStringsArray, ...values: unknown[]): Promise<number> => {
      const sql = strings.join("?");
      if (sql.includes("pg_advisory_xact_lock")) {
        state.locks.push(String(values[0]));
        return 1;
      }
      if (sql.includes("FOR UPDATE")) {
        state.onRowLock?.();
        return 1;
      }
      if (/^\s*UPDATE\b/.test(sql)) {
        if (state.failStatusWrites) throw new Error("db down");
        const row = rowsFor(sql).get(String(values[0]));
        if (!row) return 0;
        if (sql.includes('"indexedVersion" = "updatedAt"')) {
          row.indexedVersion = row.updatedAt;
          row.indexFailedAt = null;
        } else if (sql.includes('"indexFailedAt" = (now()')) {
          row.indexFailedAt = new Date();
        } else {
          throw new Error(`unexpected UPDATE: ${sql}`);
        }
        return 1;
      }
      if (sql.includes('INSERT INTO "Chunk"')) {
        const [, sourceType, sourceId, chunkIndex, content, contentHash, embedding] = values;
        state.chunks.push({
          sourceType: String(sourceType),
          sourceId: String(sourceId),
          chunkIndex: Number(chunkIndex),
          content: String(content),
          contentHash: String(contentHash),
          embedding: String(embedding),
        });
        return 1;
      }
      throw new Error(`unexpected SQL: ${sql}`);
    },
    chunk: {
      deleteMany: async ({ where }: { where: SourceWhere }): Promise<{ count: number }> => {
        const types = typeof where.sourceType === "string" ? [where.sourceType] : where.sourceType.in;
        const before = state.chunks.length;
        state.chunks = state.chunks.filter(
          (c) => !(c.sourceId === where.sourceId && types.includes(c.sourceType)),
        );
        return { count: before - state.chunks.length };
      },
    },
    application: {
      count: async ({ where }: RowWhere) => matches(state.applications.get(where.id), where.updatedAt),
      findUnique: async ({ where }: RowWhere) => state.applications.get(where.id) ?? null,
    },
    document: {
      count: async ({ where }: RowWhere) => matches(state.documents.get(where.id), where.updatedAt),
      findUnique: async ({ where }: RowWhere) => state.documents.get(where.id) ?? null,
    },
  };
  const db = {
    ...tx,
    $queryRaw: async (_strings: TemplateStringsArray, ...values: unknown[]) =>
      state.chunks
        .filter((c) => c.sourceType === values[0] && c.sourceId === values[1])
        .map(({ contentHash, embedding }) => ({ contentHash, embedding })),
    $transaction: async <T>(fn: (t: typeof tx) => Promise<T>): Promise<T> => fn(tx),
  };
  return { state, db };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: fake.db }));
vi.mock("@/lib/ai/embeddings");
vi.mock("@/lib/ai/config", () => ({
  getAiConfig: () => ({ host: "http://x", llmModel: "m", embedModel: "test-embed" }),
}));

import { embed } from "@/lib/ai/embeddings";
import { mockEmbeddings } from "@/lib/ai/__mocks__/embeddings";
import { DEFAULT_CHUNK_MAX_WORDS, DEFAULT_CHUNK_OVERLAP_WORDS } from "./chunk";
import {
  ingestApplication,
  ingestDocument,
  ingestSource,
  markIndexFailed,
  syncApplication,
  syncDocument,
} from "./ingest";

const APP_ID = "app1";
const DOC_ID = "doc1";
const HEADER = "Document: CV | Type: CV";
const words = (tag: string, n: number): string => Array.from({ length: n }, (_, i) => `${tag}${i}`).join(" ");
// Three paragraphs that each fill one default-size chunk: the second fits after the first's overlap,
// the third does not fit next to the second. Derived from the defaults so it stays at three chunks.
const MAX = DEFAULT_CHUNK_MAX_WORDS;
const OVERLAP = DEFAULT_CHUNK_OVERLAP_WORDS;
const LONG = [words("a", MAX - 10), words("b", MAX - OVERLAP - 10), words("c", MAX - OVERLAP - 10)].join(
  "\n\n",
);

const chunksOf = (sourceId: string, sourceType?: string): ChunkRow[] =>
  fake.state.chunks
    .filter((c) => c.sourceId === sourceId && (!sourceType || c.sourceType === sourceType))
    .sort((x, y) => x.chunkIndex - y.chunkIndex);

let errorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  fake.state.chunks = [];
  fake.state.applications.clear();
  fake.state.documents.clear();
  fake.state.locks = [];
  fake.state.onRowLock = undefined;
  fake.state.failStatusWrites = false;
  errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  errorSpy.mockRestore();
});

describe("ingestSource", () => {
  it("embeds every chunk on first ingest and stores them with the header", async () => {
    const result = await ingestSource("DOCUMENT", DOC_ID, LONG, HEADER);
    expect(result).toEqual({ embedded: 3, reused: 0, total: 3, skipped: false });
    const stored = chunksOf(DOC_ID);
    expect(stored.map((c) => c.chunkIndex)).toEqual([0, 1, 2]);
    for (const c of stored) {
      expect(c.content.startsWith(`${HEADER}\n\n`)).toBe(true);
      expect(c.embedding).toMatch(/^\[[\d.,]+\]$/);
    }
    // Embedded text is exactly the stored content (header included).
    expect(mockEmbeddings.texts).toEqual(stored.map((c) => c.content));
    expect(embed).toHaveBeenCalledWith(expect.any(Array), "document");
  });

  it("re-embeds nothing when the text is unchanged", async () => {
    await ingestSource("DOCUMENT", DOC_ID, LONG, HEADER);
    const before = chunksOf(DOC_ID).map((c) => c.embedding);
    vi.mocked(embed).mockClear();

    const result = await ingestSource("DOCUMENT", DOC_ID, LONG, HEADER);
    expect(result).toEqual({ embedded: 0, reused: 3, total: 3, skipped: false });
    expect(mockEmbeddings.texts).toEqual([]);
    expect(chunksOf(DOC_ID).map((c) => c.embedding)).toEqual(before);
  });

  it("re-embeds only the chunk whose paragraph changed", async () => {
    await ingestSource("DOCUMENT", DOC_ID, LONG, HEADER);
    vi.mocked(embed).mockClear();
    const edited = LONG.replace("c0 ", "EDITED ");

    const result = await ingestSource("DOCUMENT", DOC_ID, edited, HEADER);
    expect(result).toMatchObject({ embedded: 1, reused: 2, total: 3 });
    expect(mockEmbeddings.texts).toHaveLength(1);
    expect(mockEmbeddings.texts[0]).toContain("EDITED");
  });

  it("re-embeds when the header changes (e.g. a renamed company)", async () => {
    await ingestSource("DOCUMENT", DOC_ID, LONG, HEADER);
    const result = await ingestSource("DOCUMENT", DOC_ID, LONG, "Document: Old CV | Type: CV");
    expect(result).toMatchObject({ embedded: 3, reused: 0 });
  });

  it("deletes the source's chunks and embeds nothing for empty text", async () => {
    await ingestSource("DOCUMENT", DOC_ID, LONG, HEADER);
    await ingestSource("DOCUMENT", "other", "keep me", HEADER);
    vi.mocked(embed).mockClear();

    const result = await ingestSource("DOCUMENT", DOC_ID, null, HEADER);
    expect(result).toEqual({ embedded: 0, reused: 0, total: 0, skipped: false });
    expect(chunksOf(DOC_ID)).toEqual([]);
    expect(chunksOf("other")).toHaveLength(1);
    expect(mockEmbeddings.texts).toEqual([]);
  });

  it("takes the per-source lock before writing", async () => {
    await ingestSource("DOCUMENT", DOC_ID, "text", HEADER);
    expect(fake.state.locks).toEqual([`DOCUMENT:${DOC_ID}`]);
  });

  it("rejects without writing when embed returns too few vectors", async () => {
    vi.mocked(embed).mockResolvedValueOnce([]);
    await expect(ingestSource("DOCUMENT", DOC_ID, "text", HEADER)).rejects.toThrow(
      /expected 1 vectors, got 0/,
    );
    expect(chunksOf(DOC_ID)).toEqual([]);
  });

  it("rejects and keeps the old chunks when embedding fails", async () => {
    await ingestSource("DOCUMENT", DOC_ID, "old text", HEADER);
    mockEmbeddings.failNext(new Error("ollama down"));
    await expect(ingestSource("DOCUMENT", DOC_ID, "new text", HEADER)).rejects.toThrow("ollama down");
    expect(chunksOf(DOC_ID)[0]?.content).toContain("old text");
  });
});

describe("syncApplication / ingestApplication", () => {
  const app = (overrides: Partial<AppRow> = {}): AppRow => ({
    company: "Acme",
    role: "Backend Dev",
    jdText: "We need Go.",
    notes: "Recruiter was friendly.",
    updatedAt: new Date("2026-12-01T00:00:00Z"),
    ...overrides,
  });

  it("ingests the JD and the notes with their own headers", async () => {
    fake.state.applications.set(APP_ID, app());
    await syncApplication(APP_ID);
    expect(chunksOf(APP_ID, "APPLICATION_JD")[0]?.content).toBe(
      "Company: Acme | Role: Backend Dev | Source: JD\n\nWe need Go.",
    );
    expect(chunksOf(APP_ID, "APPLICATION_NOTES")[0]?.content).toBe(
      "Company: Acme | Role: Backend Dev | Source: my notes\n\nRecruiter was friendly.",
    );
  });

  it("reads the row when the job runs, so a later edit wins", async () => {
    fake.state.applications.set(APP_ID, app({ jdText: "v1 text" }));
    // The action saved v1, but the row was edited again before the after() job ran.
    fake.state.applications.set(
      APP_ID,
      app({ jdText: "v2 text", updatedAt: new Date("2026-12-02T00:00:00Z") }),
    );
    await ingestApplication(APP_ID);
    expect(chunksOf(APP_ID, "APPLICATION_JD")[0]?.content).toContain("v2 text");
    expect(mockEmbeddings.texts.join()).not.toContain("v1 text");
  });

  it("skips the write when the row changes while embedding (a newer run owns it)", async () => {
    fake.state.applications.set(APP_ID, app({ notes: null }));
    vi.mocked(embed).mockImplementationOnce(async (texts) => {
      fake.state.applications.set(APP_ID, app({ updatedAt: new Date("2026-12-03T00:00:00Z") }));
      return texts.map(() => []);
    });
    const result = await syncApplication(APP_ID);
    expect(result.skipped).toBe(true);
    expect(chunksOf(APP_ID)).toEqual([]);
  });

  it("deletes both application sources when the row is gone", async () => {
    fake.state.applications.set(APP_ID, app());
    await syncApplication(APP_ID);
    fake.state.applications.delete(APP_ID);
    vi.mocked(embed).mockClear();

    await ingestApplication(APP_ID);
    expect(chunksOf(APP_ID)).toEqual([]);
    expect(mockEmbeddings.texts).toEqual([]);
  });

  it("caps the logged error message at 200 characters", async () => {
    fake.state.applications.set(APP_ID, app());
    mockEmbeddings.failNext(new Error(`${"x".repeat(150)}${"SECRET".repeat(50)}`));
    await ingestApplication(APP_ID);
    const logged = (errorSpy.mock.calls[0]?.[1] as { error: string }).error;
    expect(logged).toHaveLength(200);
    expect(logged).not.toContain("SECRET".repeat(10));
  });

  it("logs without content and does not throw when Ollama is down", async () => {
    fake.state.applications.set(APP_ID, app({ jdText: "secret JD" }));
    mockEmbeddings.failNext(new Error("ollama down"));
    await expect(ingestApplication(APP_ID)).resolves.toBeUndefined();
    expect(errorSpy).toHaveBeenCalledWith("[rag] ingest failed", {
      source: "application",
      id: APP_ID,
      error: "ollama down",
    });
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("secret JD");
  });
});

describe("index status", () => {
  const V1 = new Date("2026-12-01T00:00:00Z");
  const V2 = new Date("2026-12-02T00:00:00Z");
  const app = (updatedAt: Date): AppRow => ({
    company: "Acme",
    role: "Dev",
    jdText: "Go.",
    notes: null,
    updatedAt,
  });
  const doc = (updatedAt: Date): DocRow => ({ title: "CV", content: "Go.", type: "CV", updatedAt });

  it("records the indexed version of an application and clears an old failure", async () => {
    fake.state.applications.set(APP_ID, { ...app(V1), indexFailedAt: new Date("2026-11-30T00:00:00Z") });
    await syncApplication(APP_ID);
    const row = fake.state.applications.get(APP_ID);
    expect(row?.indexedVersion).toEqual(V1);
    expect(row?.indexFailedAt).toBeNull();
  });

  it("records the indexed version of a document", async () => {
    fake.state.documents.set(DOC_ID, doc(V1));
    await syncDocument(DOC_ID);
    expect(fake.state.documents.get(DOC_ID)?.indexedVersion).toEqual(V1);
  });

  it("does not record a skipped run", async () => {
    fake.state.applications.set(APP_ID, app(V1));
    vi.mocked(embed).mockImplementationOnce(async (texts) => {
      fake.state.applications.set(APP_ID, app(V2));
      return texts.map(() => []);
    });
    await syncApplication(APP_ID);
    expect(fake.state.applications.get(APP_ID)?.indexedVersion).toBeUndefined();
  });

  it("does not mark a newer version indexed when a save lands before the status write", async () => {
    fake.state.documents.set(DOC_ID, doc(V1));
    fake.state.onRowLock = () => fake.state.documents.set(DOC_ID, doc(V2));
    await syncDocument(DOC_ID);
    expect(fake.state.documents.get(DOC_ID)?.indexedVersion).toBeUndefined();
  });

  it.each([
    [
      "application",
      () => fake.state.applications.set(APP_ID, app(V1)),
      () => ingestApplication(APP_ID),
      () => fake.state.applications.get(APP_ID),
    ],
    [
      "document",
      () => fake.state.documents.set(DOC_ID, doc(V1)),
      () => ingestDocument(DOC_ID),
      () => fake.state.documents.get(DOC_ID),
    ],
  ] as const)("records a failed %s ingest", async (_kind, seed, run, read) => {
    seed();
    mockEmbeddings.failNext(new Error("ollama down"));
    await run();
    expect(read()?.indexFailedAt).toBeInstanceOf(Date);
    expect(read()?.indexedVersion).toBeUndefined();
  });

  it("only logs when the failure itself cannot be recorded", async () => {
    fake.state.applications.set(APP_ID, app(V1));
    mockEmbeddings.failNext(new Error("ollama down"));
    fake.state.failStatusWrites = true;
    await expect(ingestApplication(APP_ID)).resolves.toBeUndefined();
    expect(errorSpy).toHaveBeenCalledWith("[rag] could not record index failure", {
      source: "application",
      id: APP_ID,
      error: "db down",
    });
  });

  it("records a failure without the row existing as a no-op", async () => {
    await expect(markIndexFailed("document", "missing")).resolves.toBeUndefined();
    expect(errorSpy).not.toHaveBeenCalled();
  });
});

describe("syncDocument / ingestDocument", () => {
  it("ingests a document with its header", async () => {
    fake.state.documents.set(DOC_ID, {
      title: "My CV",
      content: "Ten years of Go.",
      type: "CV",
      updatedAt: new Date(),
    });
    await syncDocument(DOC_ID);
    expect(chunksOf(DOC_ID)[0]?.content).toBe("Document: My CV | Type: CV\n\nTen years of Go.");
  });

  it("deletes chunks and embeds nothing for a missing row", async () => {
    await ingestSource("DOCUMENT", DOC_ID, "stale", HEADER);
    vi.mocked(embed).mockClear();
    await ingestDocument(DOC_ID);
    expect(chunksOf(DOC_ID)).toEqual([]);
    expect(mockEmbeddings.texts).toEqual([]);
  });

  it("does not throw when embedding fails", async () => {
    fake.state.documents.set(DOC_ID, { title: "N", content: "x", type: "NOTE", updatedAt: new Date() });
    mockEmbeddings.failNext(new Error("boom"));
    await expect(ingestDocument(DOC_ID)).resolves.toBeUndefined();
    expect(errorSpy).toHaveBeenCalledWith("[rag] ingest failed", {
      source: "document",
      id: DOC_ID,
      error: "boom",
    });
  });
});
