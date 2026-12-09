import { beforeEach, vi } from "vitest";
import type { complete as realComplete, completeJson as realCompleteJson } from "../llm";

export { DEFAULT_NUM_PREDICT, DEFAULT_TIMEOUT_MS } from "../defaults";
export { LlmJsonError, LlmUnavailableError } from "../errors";

type Queued = { kind: "text"; value: string } | { kind: "json"; value: unknown };

let queue: Queued[] = [];
let prompts: string[] = [];

function next(): Queued {
  const item = queue.shift();
  if (!item) throw new Error("llm mock: queue is empty");
  return item;
}

export const mockLlm = {
  queueText(value: string): void {
    queue.push({ kind: "text", value });
  },
  queueJson(value: unknown): void {
    queue.push({ kind: "json", value });
  },
  /** Prompts received since the last reset, in call order. */
  get prompts(): readonly string[] {
    return prompts;
  },
  reset(): void {
    queue = [];
    prompts = [];
  },
};

// Auto-reset so queued fixtures and recorded prompts never leak between tests.
beforeEach(() => {
  mockLlm.reset();
  complete.mockClear();
  completeJson.mockClear();
});

export const complete = vi.fn<typeof realComplete>(async (prompt) => {
  prompts.push(prompt);
  const item = next();
  if (item.kind !== "text") throw new Error("llm mock: expected queued text, got json");
  return item.value;
});

export const completeJson = vi.fn<typeof realCompleteJson>(async (schema, prompt) => {
  prompts.push(prompt);
  const item = next();
  if (item.kind !== "json") throw new Error("llm mock: expected queued json, got text");
  return schema.parse(item.value);
});
