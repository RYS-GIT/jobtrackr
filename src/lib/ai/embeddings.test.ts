import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EmbedRequest, EmbedResponse } from "ollama";

type EmbedFn = (req: EmbedRequest) => Promise<Partial<EmbedResponse>>;

const ollamaEmbed = vi.fn<EmbedFn>();

// "server-only" throws outside a React Server Components build.
vi.mock("server-only", () => ({}));

vi.mock("ollama", () => ({
  Ollama: class {
    embed = ollamaEmbed;
  },
}));

vi.mock("./config", () => ({
  getAiConfig: () => ({ host: "http://x", llmModel: "m", embedModel: "embed-model" }),
}));

import { EMBED_BATCH_SIZE } from "./defaults";
import { EMBED_DIM, EmbeddingShapeError, embed, LlmUnavailableError } from "./embeddings";

const vec = (n: number): number[] => Array.from({ length: EMBED_DIM }, () => n);

function echoVectors(req: EmbedRequest): Promise<Partial<EmbedResponse>> {
  const input = Array.isArray(req.input) ? req.input : [req.input];
  return Promise.resolve({ embeddings: input.map((_, i) => vec(i)) });
}

beforeEach(() => {
  ollamaEmbed.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("embed", () => {
  it("returns [] for no input without calling Ollama", async () => {
    await expect(embed([], "document")).resolves.toEqual([]);
    expect(ollamaEmbed).not.toHaveBeenCalled();
  });

  it("uses the env model and the search_document prefix for chunks", async () => {
    ollamaEmbed.mockImplementation(echoVectors);
    const result = await embed(["a", "b"], "document");
    expect(result).toHaveLength(2);
    expect(ollamaEmbed).toHaveBeenCalledWith({
      model: "embed-model",
      input: ["search_document: a", "search_document: b"],
    });
  });

  it("uses the search_query prefix for queries", async () => {
    ollamaEmbed.mockImplementation(echoVectors);
    await embed(["what stack?"], "query");
    expect(ollamaEmbed.mock.calls[0]?.[0].input).toEqual(["search_query: what stack?"]);
  });

  it("batches large inputs and keeps order", async () => {
    ollamaEmbed.mockImplementation(echoVectors);
    const texts = Array.from({ length: EMBED_BATCH_SIZE + 3 }, (_, i) => `t${i}`);
    const result = await embed(texts, "document");
    expect(ollamaEmbed).toHaveBeenCalledTimes(2);
    expect(result).toHaveLength(texts.length);
    expect(result[EMBED_BATCH_SIZE]?.[0]).toBe(0); // first vector of the second batch
  });

  it("wraps transport errors in LlmUnavailableError", async () => {
    ollamaEmbed.mockRejectedValue(new Error("fetch failed"));
    await expect(embed(["a"], "document")).rejects.toThrow(LlmUnavailableError);
    await expect(embed(["a"], "document")).rejects.toThrow(/embed-model.*fetch failed/);
  });

  it("rejects vectors with the wrong dimension", async () => {
    ollamaEmbed.mockResolvedValue({ embeddings: [[1, 2, 3]] });
    await expect(embed(["a"], "document")).rejects.toThrow(EmbeddingShapeError);
  });

  it("rejects a response with the wrong number of vectors", async () => {
    ollamaEmbed.mockResolvedValue({ embeddings: [vec(1)] });
    await expect(embed(["a", "b"], "document")).rejects.toThrow(EmbeddingShapeError);
  });

  it("times out with LlmUnavailableError", async () => {
    vi.useFakeTimers();
    ollamaEmbed.mockReturnValue(new Promise(() => {}));
    const pending = expect(embed(["a"], "document", { timeoutMs: 1000 })).rejects.toThrow(
      /timed out after 1000ms/,
    );
    await vi.advanceTimersByTimeAsync(1000);
    await pending;
  });
});
