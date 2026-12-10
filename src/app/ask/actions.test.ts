import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AskResult } from "@/lib/rag/answer";

const askQuestion = vi.hoisted(() => vi.fn<(input: unknown) => Promise<AskResult>>());

vi.mock("@/lib/rag/answer", () => ({ askQuestion }));

import { askAction } from "./actions";

const CHUNK_TEXT = "Salary 72,000 - 90,000 EUR. Private CV text.";

beforeEach(() => {
  askQuestion.mockReset();
});

describe("askAction", () => {
  it("passes the raw input to askQuestion", async () => {
    askQuestion.mockResolvedValue({ ok: false, message: "Ask a longer question" });
    await askAction(42);
    expect(askQuestion).toHaveBeenCalledWith(42);
  });

  it("passes errors through unchanged", async () => {
    const error = {
      ok: false as const,
      message: "Couldn't reach the local AI. Is Ollama running? Start it and try again.",
    };
    askQuestion.mockResolvedValue(error);
    expect(await askAction("Is it remote?")).toEqual(error);
  });

  it("returns only the answer and citations, never the retrieved chunk text", async () => {
    askQuestion.mockResolvedValue({
      ok: true,
      answer: "It pays 72k to 90k [1].",
      refused: false,
      citedNumbers: [1],
      citations: [
        {
          n: 1,
          label: "Norvale Systems — Backend",
          sourceType: "APPLICATION_JD",
          sourceId: "app1",
          href: "/applications/app1/edit",
        },
      ],
      retrieved: [
        {
          chunkId: "c1",
          content: CHUNK_TEXT,
          score: 0.8,
          sourceType: "APPLICATION_JD",
          sourceId: "app1",
          sourceName: "Norvale Systems",
          label: "Norvale Systems — Backend",
        },
      ],
    });

    const result = await askAction("What is the salary?");

    expect(result).toEqual({
      ok: true,
      answer: "It pays 72k to 90k [1].",
      refused: false,
      citations: [
        {
          n: 1,
          label: "Norvale Systems — Backend",
          sourceType: "APPLICATION_JD",
          sourceId: "app1",
          href: "/applications/app1/edit",
        },
      ],
    });
    expect(result).not.toHaveProperty("retrieved");
    expect(JSON.stringify(result)).not.toContain(CHUNK_TEXT);
  });
});
