import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = {
  chunkId: string;
  content: string;
  score: number;
  sourceType: "APPLICATION_JD" | "APPLICATION_NOTES" | "DOCUMENT";
  sourceId: string;
  company: string | null;
  role: string | null;
  title: string | null;
};

const fake = vi.hoisted(() => {
  const state = { rows: [] as Row[], calls: [] as { sql: string; values: unknown[] }[], minScore: 0.45 };
  const db = {
    $queryRaw: async (strings: TemplateStringsArray, ...values: unknown[]) => {
      state.calls.push({ sql: strings.join("?"), values });
      return state.rows;
    },
  };
  return { state, db };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: fake.db }));
vi.mock("@/lib/ai/embeddings");
vi.mock("@/lib/ai/config", () => ({
  getAiConfig: () => ({ host: "http://x", llmModel: "m", embedModel: "e", ragMinScore: fake.state.minScore }),
}));

import { embed } from "@/lib/ai/embeddings";
import { fakeVector } from "@/lib/ai/__mocks__/embeddings";
import { retrieve } from "./retrieve";

const row = (over: Partial<Row>): Row => ({
  chunkId: "c1",
  content: "text",
  score: 0.8,
  sourceType: "APPLICATION_JD",
  sourceId: "a1",
  company: "Acme",
  role: "Backend Engineer",
  title: null,
  ...over,
});

beforeEach(() => {
  fake.state.rows = [];
  fake.state.calls = [];
  fake.state.minScore = 0.45;
});

describe("retrieve", () => {
  it("embeds the question as a query and sends the vector, all source types and k=5", async () => {
    await retrieve("What is the salary?");
    expect(embed).toHaveBeenCalledWith(["What is the salary?"], "query");
    const call = fake.state.calls[0];
    expect(call?.sql).toContain("<=>");
    expect(call?.values[0]).toBe(`[${fakeVector("What is the salary?").join(",")}]`);
    expect(call?.values[1]).toEqual(["APPLICATION_JD", "APPLICATION_NOTES", "DOCUMENT"]);
    expect(call?.values[2]).toBe(5);
  });

  it("passes k and a source type filter", async () => {
    await retrieve("q", { k: 3, sourceTypes: ["DOCUMENT"] });
    expect(fake.state.calls[0]?.values.slice(1)).toEqual([["DOCUMENT"], 3]);
  });

  it("drops results below the configured threshold, keeping order", async () => {
    fake.state.rows = [
      row({ chunkId: "a", score: 0.7 }),
      row({ chunkId: "b", score: 0.45 }),
      row({ chunkId: "c", score: 0.3 }),
    ];
    const result = await retrieve("q");
    expect(result.map((r) => r.chunkId)).toEqual(["a", "b"]);
  });

  it("uses RAG_MIN_SCORE from config, overridden by the minScore option", async () => {
    fake.state.rows = [row({ score: 0.6 })];
    fake.state.minScore = 0.65;
    expect(await retrieve("q")).toHaveLength(0);
    expect(await retrieve("q", { minScore: 0 })).toHaveLength(1);
  });

  it("builds labels and source names for each source type", async () => {
    fake.state.rows = [
      row({ chunkId: "jd" }),
      row({ chunkId: "notes", sourceType: "APPLICATION_NOTES" }),
      row({
        chunkId: "doc",
        sourceType: "DOCUMENT",
        sourceId: "d1",
        company: null,
        role: null,
        title: "My CV",
      }),
    ];
    const result = await retrieve("q");
    expect(result.map(({ label, sourceName }) => ({ label, sourceName }))).toEqual([
      { label: "Acme — Backend Engineer", sourceName: "Acme" },
      { label: "Acme — Backend Engineer (notes)", sourceName: "Acme" },
      { label: "My CV", sourceName: "My CV" },
    ]);
    expect(result[2]).toMatchObject({ sourceType: "DOCUMENT", sourceId: "d1", score: 0.8 });
  });

  it.each([{ k: 0 }, { k: 21 }, { k: 1.5 }, { minScore: 2 }, { sourceTypes: [] }])(
    "rejects invalid options %j before embedding",
    async (opts) => {
      await expect(retrieve("q", opts)).rejects.toThrow();
      expect(embed).not.toHaveBeenCalled();
    },
  );
});
