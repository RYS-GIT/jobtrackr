import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/llm");
// "server-only" throws outside a React Server Components build.
vi.mock("server-only", () => ({}));

import { completeJson, LlmJsonError, LlmUnavailableError } from "@/lib/ai/llm";
import { mockLlm } from "./__mocks__/llm";
import { JD_UNAVAILABLE_MESSAGE, JD_UNREADABLE_MESSAGE, parseJobDescription } from "./jd-parser";
import { JD_PARSER_NUM_PREDICT } from "./prompts/jd-parser";

const JD = "Acme GmbH is hiring a Senior Backend Engineer in Berlin. Must know Go and Postgres.";

const fixture = {
  company: "Acme GmbH",
  role: "Senior Backend Engineer",
  location: "Berlin",
  seniority: "Senior",
  requiredSkills: ["Go", "Postgres"],
  niceToHaveSkills: [],
};

const fixtureCases = [
  {
    file: "jd-frontend-react.txt",
    expected: {
      company: "Brightloop Labs",
      role: "Frontend Engineer",
      location: "Remote (EU time zones)",
      seniority: "Mid-level",
      requiredSkills: ["React", "Next.js", "TypeScript", "HTML", "CSS", "Git"],
      niceToHaveSkills: ["Tailwind CSS", "TanStack Query", "Playwright", "Node.js"],
    },
    // Lines that must reach the model untouched.
    keepLines: [
      "Frontend Engineer (React / Next.js) — Brightloop Labs",
      "- Solid TypeScript skills and experience with Next.js",
    ],
  },
  {
    file: "jd-backend-dotnet.txt",
    expected: {
      company: "Norvale Systems GmbH",
      role: "Senior Backend Engineer (.NET)",
      location: "Munich, Germany (hybrid)",
      seniority: "Senior",
      requiredSkills: [
        "C#",
        ".NET",
        "ASP.NET Core",
        "Entity Framework Core",
        "SQL Server",
        "Azure",
        "Docker",
        "xUnit",
      ],
      niceToHaveSkills: ["CQRS", "Terraform", "Bicep", "OpenTelemetry", "Redis", "gRPC", "Blazor"],
    },
    keepLines: [
      "SENIOR BACKEND ENGINEER (.NET) -- Norvale Systems GmbH",
      "* Entity Framework Core and strong SQL (SQL Server, query tuning, indexing)",
    ],
  },
];

describe("parseJobDescription with JD fixtures", () => {
  it.each(fixtureCases)("parses $file with the mock", async ({ file, expected, keepLines }) => {
    const jd = readFileSync(join(process.cwd(), "tests/fixtures", file), "utf8");
    mockLlm.queueJson(expected);

    await expect(parseJobDescription(jd)).resolves.toEqual({ ok: true, data: expected });

    expect(completeJson).toHaveBeenCalledTimes(1);
    const prompt = mockLlm.prompts[0] ?? "";
    // The injection filter must not eat legitimate JD content.
    for (const line of keepLines) expect(prompt).toContain(line);
    expect(prompt.length).toBeGreaterThan(jd.length * 0.95);
  });
});

describe("parseJobDescription", () => {
  it("returns the parsed fields", async () => {
    mockLlm.queueJson(fixture);
    await expect(parseJobDescription(JD)).resolves.toEqual({ ok: true, data: fixture });
  });

  it("sends the JD inside the prompt with a capped num_predict", async () => {
    mockLlm.queueJson(fixture);
    await parseJobDescription(JD);
    expect(mockLlm.prompts[0]).toContain(JD);
    expect(completeJson).toHaveBeenCalledWith(expect.anything(), expect.any(String), {
      numPredict: JD_PARSER_NUM_PREDICT,
    });
  });

  it("rejects too-short input without calling the model", async () => {
    const result = await parseJobDescription("short");
    expect(result.ok).toBe(false);
    expect(completeJson).not.toHaveBeenCalled();
  });

  it("rejects non-string input without calling the model", async () => {
    const result = await parseJobDescription(42);
    expect(result.ok).toBe(false);
    expect(completeJson).not.toHaveBeenCalled();
  });

  it("returns a friendly message when Ollama is down", async () => {
    vi.mocked(completeJson).mockRejectedValueOnce(
      new LlmUnavailableError("llama", new Error("ECONNREFUSED")),
    );
    const result = await parseJobDescription(JD);
    expect(result).toEqual({ ok: false, message: JD_UNAVAILABLE_MESSAGE });
    expect(JD_UNAVAILABLE_MESSAGE).not.toContain("ECONNREFUSED");
  });

  it("returns a friendly message when the model output is invalid, without leaking it", async () => {
    vi.mocked(completeJson).mockRejectedValueOnce(new LlmJsonError("SECRET RAW OUTPUT", "bad"));
    const result = await parseJobDescription(JD);
    expect(result).toEqual({ ok: false, message: JD_UNREADABLE_MESSAGE });
  });

  it("returns a generic message for unexpected errors", async () => {
    vi.mocked(completeJson).mockRejectedValueOnce(new Error("boom " + JD));
    const result = await parseJobDescription(JD);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).not.toContain("boom");
      expect(result.message).not.toContain(JD);
    }
  });
});
