import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/llm");
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { completeJson } from "@/lib/ai/llm";
import { mockLlm } from "@/lib/ai/__mocks__/llm";
import { parseJobDescriptionAction } from "./actions";

const JD = "Acme GmbH is hiring a Senior Backend Engineer in Berlin. Must know Go and Postgres.";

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
