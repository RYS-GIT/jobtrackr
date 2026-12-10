import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GenerateRequest, GenerateResponse } from "ollama";
import { z } from "zod";

type GenerateFn = (req: GenerateRequest & { stream: false }) => Promise<Partial<GenerateResponse>>;

const generate = vi.fn<GenerateFn>();

// "server-only" throws outside a React Server Components build.
vi.mock("server-only", () => ({}));

vi.mock("ollama", () => ({
  Ollama: class {
    generate = generate;
  },
}));

vi.mock("./config", () => ({
  getAiConfig: () => ({ host: "http://x", llmModel: "test-model", embedModel: "e" }),
}));

import {
  complete,
  completeJson,
  DEFAULT_NUM_PREDICT,
  DEFAULT_TIMEOUT_MS,
  LlmJsonError,
  LlmUnavailableError,
} from "./llm";

const schema = z.object({ title: z.string(), score: z.number() });

beforeEach(() => {
  generate.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("complete", () => {
  it("passes model, prompt and default num_predict, returns text", async () => {
    generate.mockResolvedValue({ response: "hello" });
    await expect(complete("hi")).resolves.toBe("hello");
    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "test-model",
        prompt: "hi",
        stream: false,
        options: expect.objectContaining({ num_predict: DEFAULT_NUM_PREDICT }),
      }),
    );
  });

  it("honours a numPredict override", async () => {
    generate.mockResolvedValue({ response: "ok" });
    await complete("hi", { numPredict: 42 });
    expect(generate.mock.calls[0]?.[0].options?.num_predict).toBe(42);
  });

  it("passes temperature, num_ctx and seed only when given", async () => {
    generate.mockResolvedValue({ response: "ok" });
    await complete("hi");
    await complete("hi", { temperature: 0, numCtx: 8192, seed: 42 });
    expect(generate.mock.calls[0]?.[0].options).toEqual({ num_predict: DEFAULT_NUM_PREDICT });
    expect(generate.mock.calls[1]?.[0].options).toMatchObject({ temperature: 0, num_ctx: 8192, seed: 42 });
  });

  it("rejects a non-integer seed", async () => {
    await expect(complete("hi", { seed: 1.5 })).rejects.toThrow();
    expect(generate).not.toHaveBeenCalled();
  });
});

describe("completeJson", () => {
  it("sends a JSON schema as format and returns typed data", async () => {
    generate.mockResolvedValue({ response: '{"title":"Dev","score":3}' });
    const result = await completeJson(schema, "extract");
    expect(result).toEqual({ title: "Dev", score: 3 });
    const call = generate.mock.calls[0]?.[0];
    expect(call?.format).toMatchObject({ type: "object", properties: { title: { type: "string" } } });
    expect(call?.options?.num_predict).toBe(DEFAULT_NUM_PREDICT);
    expect(call?.options?.temperature).toBe(0);
  });

  it("retries once after invalid JSON", async () => {
    generate
      .mockResolvedValueOnce({ response: "not json" })
      .mockResolvedValueOnce({ response: '{"title":"Dev","score":1}' });
    await expect(completeJson(schema, "p")).resolves.toEqual({ title: "Dev", score: 1 });
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("retries once after a schema mismatch", async () => {
    generate
      .mockResolvedValueOnce({ response: '{"title":"Dev","score":"high"}' })
      .mockResolvedValueOnce({ response: '{"title":"Dev","score":2}' });
    await expect(completeJson(schema, "p")).resolves.toEqual({ title: "Dev", score: 2 });
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("throws LlmJsonError after two failures, with exactly two calls", async () => {
    generate.mockResolvedValue({ response: "{}" });
    await expect(completeJson(schema, "p")).rejects.toBeInstanceOf(LlmJsonError);
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("adds the validation issues to the retry prompt", async () => {
    generate
      .mockResolvedValueOnce({ response: '{"title":"Dev","score":"high"}' })
      .mockResolvedValueOnce({ response: '{"title":"Dev","score":2}' });
    await completeJson(schema, "p");
    expect(generate.mock.calls[0]?.[0].prompt).toBe("p");
    expect(generate.mock.calls[1]?.[0].prompt).toMatch(/previous reply was invalid.*score/);
  });

  it("reports truncation when done_reason is length", async () => {
    generate.mockResolvedValue({ response: '{"title":"De', done_reason: "length" });
    await expect(completeJson(schema, "p")).rejects.toThrow(/truncated/);
  });

  it("truncates raw output kept on LlmJsonError", async () => {
    generate.mockResolvedValue({ response: "x".repeat(1000) });
    const err = await completeJson(schema, "p").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(LlmJsonError);
    expect((err as LlmJsonError).raw.length).toBeLessThanOrEqual(200);
  });
});

describe("errors", () => {
  it("applies the 90s default timeout to a hanging call", async () => {
    vi.useFakeTimers();
    generate.mockReturnValue(new Promise(() => {}));
    const result = expect(complete("hi")).rejects.toThrow(/timed out after 90000ms/);
    await vi.advanceTimersByTimeAsync(DEFAULT_TIMEOUT_MS);
    await result;
  });

  it("shares one deadline across the retry", async () => {
    vi.useFakeTimers();
    generate
      .mockImplementationOnce(
        () => new Promise((resolve) => setTimeout(() => resolve({ response: "not json" }), 60)),
      )
      .mockReturnValueOnce(new Promise(() => {}));
    const result = expect(completeJson(schema, "p", { timeoutMs: 100 })).rejects.toThrow(
      /timed out after 100ms/,
    );
    await vi.advanceTimersByTimeAsync(100);
    await result;
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("does not label config errors as Ollama being unavailable", async () => {
    generate.mockResolvedValue({ response: "ok" });
    await expect(complete("hi", { timeoutMs: 0 })).rejects.not.toBeInstanceOf(LlmUnavailableError);
  });

  it("rejects invalid options", async () => {
    await expect(complete("hi", { timeoutMs: -1 })).rejects.toThrow();
    await expect(completeJson(schema, "p", { numPredict: 1.5 })).rejects.toThrow();
    expect(generate).not.toHaveBeenCalled();
  });

  it("returns an empty string when the response field is missing", async () => {
    generate.mockResolvedValue({});
    await expect(complete("hi")).resolves.toBe("");
  });

  it("throws LlmUnavailableError with a timed out message when Ollama hangs", async () => {
    generate.mockReturnValue(new Promise(() => {}));
    await expect(complete("hi", { timeoutMs: 10 })).rejects.toThrow(/timed out/);
    await expect(complete("hi", { timeoutMs: 10 })).rejects.toBeInstanceOf(LlmUnavailableError);
    await expect(completeJson(schema, "p", { timeoutMs: 10 })).rejects.toThrow(/timed out/);
  });

  it("wraps transport failures in LlmUnavailableError", async () => {
    generate.mockRejectedValue(new Error("fetch failed"));
    await expect(complete("hi")).rejects.toBeInstanceOf(LlmUnavailableError);
    await expect(completeJson(schema, "p")).rejects.toThrow(/ollama serve/);
  });
});
