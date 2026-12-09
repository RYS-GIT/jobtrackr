import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("@/lib/ai/llm");

import { complete, completeJson, LlmJsonError } from "@/lib/ai/llm";
import { mockLlm } from "./__mocks__/llm";

const schema = z.object({ name: z.string() });

describe("llm mock", () => {
  it("returns a queued text for complete", async () => {
    mockLlm.queueText("fake");
    await expect(complete("x")).resolves.toBe("fake");
  });

  it("returns a queued fixture that passes the schema", async () => {
    mockLlm.queueJson({ name: "Acme" });
    await expect(completeJson(schema, "x")).resolves.toEqual({ name: "Acme" });
  });

  it("rejects a fixture that fails the schema", async () => {
    mockLlm.queueJson({ name: 5 });
    await expect(completeJson(schema, "x")).rejects.toThrow();
  });

  it("throws when nothing is queued", async () => {
    await expect(complete("x")).rejects.toThrow(/queue/i);
  });

  it("records prompts and auto-resets between tests", async () => {
    expect(mockLlm.prompts).toEqual([]);
    mockLlm.queueText("a");
    await complete("first prompt");
    expect(mockLlm.prompts).toEqual(["first prompt"]);
  });

  it("starts each test with an empty queue", async () => {
    await expect(complete("x")).rejects.toThrow(/queue/i);
  });

  it("keeps the real error classes available under the mock", () => {
    expect(new LlmJsonError("raw", "bad")).toBeInstanceOf(Error);
  });

  it("clears call history between tests", () => {
    expect(complete).not.toHaveBeenCalled();
    expect(completeJson).not.toHaveBeenCalled();
  });
});
