import { describe, expect, it } from "vitest";
import {
  APPLICATION_NAME_MAX_CHARS,
  APPLICATION_NOTES_MAX_CHARS,
  APPLICATION_URL_MAX_CHARS,
  applicationFiltersSchema,
  applicationIdSchema,
  applicationInputSchema,
  JD_PARSED_MAX_CHARS,
  JD_TEXT_MAX_CHARS,
  jdParsedSchema,
  jdTextInputSchema,
} from "./schemas";

const parsedJd = {
  company: "Acme",
  role: "Dev",
  location: null,
  seniority: null,
  requiredSkills: ["TypeScript"],
  niceToHaveSkills: [],
};

describe("jdParsedSchema", () => {
  it("accepts nulls and empty arrays", () => {
    expect(jdParsedSchema.parse(parsedJd)).toEqual(parsedJd);
  });

  it("trims strings", () => {
    const parsed = jdParsedSchema.parse({ ...parsedJd, company: "  Acme  " });
    expect(parsed.company).toBe("Acme");
  });

  it("rejects wrong types", () => {
    expect(jdParsedSchema.safeParse({ ...parsedJd, requiredSkills: "TS" }).success).toBe(false);
    expect(jdParsedSchema.safeParse({ ...parsedJd, company: 5 }).success).toBe(false);
  });

  it("caps the number and length of skills", () => {
    const many = Array.from({ length: 26 }, (_, i) => `skill${i}`);
    expect(jdParsedSchema.safeParse({ ...parsedJd, requiredSkills: many }).success).toBe(false);
    expect(
      jdParsedSchema.safeParse({ ...parsedJd, niceToHaveSkills: ["x".repeat(81)] }).success,
    ).toBe(false);
  });
});

describe("jdTextInputSchema", () => {
  it("rejects very short and very long text", () => {
    expect(jdTextInputSchema.safeParse("too short").success).toBe(false);
    expect(jdTextInputSchema.safeParse("x".repeat(20_001)).success).toBe(false);
  });

  it("accepts a normal JD", () => {
    expect(jdTextInputSchema.safeParse("We are hiring a backend developer.").success).toBe(true);
  });
});

describe("applicationInputSchema.jdParsed", () => {
  const base = { company: "Acme", role: "Dev" };

  it("parses a valid JSON string", () => {
    const parsed = applicationInputSchema.parse({ ...base, jdParsed: JSON.stringify(parsedJd) });
    expect(parsed.jdParsed).toEqual(parsedJd);
  });

  it("treats blank as not provided", () => {
    expect(applicationInputSchema.parse({ ...base, jdParsed: "" }).jdParsed).toBeUndefined();
  });

  it("rejects oversized JSON before parsing", () => {
    const big = JSON.stringify({ ...parsedJd, company: "x".repeat(JD_PARSED_MAX_CHARS) });
    expect(applicationInputSchema.safeParse({ ...base, jdParsed: big }).success).toBe(false);
  });

  it("rejects malformed JSON and wrong shapes", () => {
    expect(applicationInputSchema.safeParse({ ...base, jdParsed: "{nope" }).success).toBe(false);
    expect(
      applicationInputSchema.safeParse({ ...base, jdParsed: JSON.stringify({ company: 1 }) }).success,
    ).toBe(false);
  });
});

describe("applicationInputSchema", () => {
  it("accepts valid input and defaults status", () => {
    const parsed = applicationInputSchema.parse({ company: "Acme", role: "Dev" });
    expect(parsed.status).toBe("APPLIED");
  });

  it("rejects empty company", () => {
    expect(applicationInputSchema.safeParse({ company: " ", role: "Dev" }).success).toBe(false);
  });

  it("rejects missing role with a message", () => {
    const result = applicationInputSchema.safeParse({ company: "Acme", role: "" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Role is required");
  });

  it("accepts url, appliedOn and jdText", () => {
    const parsed = applicationInputSchema.parse({
      company: "Acme",
      role: "Dev",
      url: "https://acme.example/jobs/1",
      appliedOn: "2026-11-02",
      jdText: " Build things ",
    });
    expect(parsed.appliedOn).toBeInstanceOf(Date);
    expect(parsed.jdText).toBe("Build things");
  });

  it("rejects an invalid url", () => {
    expect(
      applicationInputSchema.safeParse({ company: "Acme", role: "Dev", url: "nope" }).success,
    ).toBe(false);
  });

  it.each(["javascript:alert(1)", "data:text/html,<script>alert(1)</script>", "ftp://acme.example/jd"])(
    "rejects non-http(s) url %j",
    (url) => {
      expect(applicationInputSchema.safeParse({ company: "Acme", role: "Dev", url }).success).toBe(false);
    },
  );

  it("accepts http and https urls", () => {
    for (const url of ["http://acme.example", "HTTPS://acme.example/jobs?id=1"]) {
      expect(applicationInputSchema.safeParse({ company: "Acme", role: "Dev", url }).success).toBe(true);
    }
  });

  it.each([
    ["company", APPLICATION_NAME_MAX_CHARS],
    ["role", APPLICATION_NAME_MAX_CHARS],
    ["jdText", JD_TEXT_MAX_CHARS],
    ["notes", APPLICATION_NOTES_MAX_CHARS],
  ] as const)("caps %s at %i characters", (field, max) => {
    const base = { company: "Acme", role: "Dev" };
    expect(applicationInputSchema.safeParse({ ...base, [field]: "x".repeat(max) }).success).toBe(true);
    expect(applicationInputSchema.safeParse({ ...base, [field]: "x".repeat(max + 1) }).success).toBe(false);
  });

  it("caps url length", () => {
    const url = `https://acme.example/${"a".repeat(APPLICATION_URL_MAX_CHARS)}`;
    expect(applicationInputSchema.safeParse({ company: "Acme", role: "Dev", url }).success).toBe(false);
  });

  it("turns empty optional form fields into undefined", () => {
    const parsed = applicationInputSchema.parse({
      company: "Acme",
      role: "Dev",
      url: "",
      appliedOn: "",
      jdText: "",
      notes: "",
    });
    expect(parsed.url).toBeUndefined();
    expect(parsed.appliedOn).toBeUndefined();
    expect(parsed.jdText).toBeUndefined();
    expect(parsed.notes).toBeUndefined();
  });

  it("turns whitespace-only optional fields into undefined", () => {
    const parsed = applicationInputSchema.parse({
      company: "Acme",
      role: "Dev",
      url: "  ",
      appliedOn: " ",
      jdText: "\n\t",
      notes: "   ",
    });
    expect(parsed.url).toBeUndefined();
    expect(parsed.appliedOn).toBeUndefined();
    expect(parsed.jdText).toBeUndefined();
    expect(parsed.notes).toBeUndefined();
  });

  it("accepts a valid status and rejects an unknown one", () => {
    expect(
      applicationInputSchema.parse({ company: "Acme", role: "Dev", status: "OFFER" }).status,
    ).toBe("OFFER");
    expect(
      applicationInputSchema.safeParse({ company: "Acme", role: "Dev", status: "GHOSTED" })
        .success,
    ).toBe(false);
  });

  it("parses FormData entries and drops extra keys", () => {
    const formData = new FormData();
    formData.set("company", "Acme");
    formData.set("role", "Dev");
    formData.set("status", "INTERVIEW");
    formData.set("url", "");
    formData.set("$ACTION_ID_abc", "");
    const parsed = applicationInputSchema.parse(Object.fromEntries(formData));
    expect(parsed).toEqual({ company: "Acme", role: "Dev", status: "INTERVIEW" });
  });
});

describe("applicationFiltersSchema", () => {
  it("accepts a valid status and a trimmed search", () => {
    expect(applicationFiltersSchema.parse({ status: "OFFER", q: "  acme " })).toEqual({
      status: "OFFER",
      q: "acme",
    });
  });

  it("drops an unknown status instead of failing", () => {
    expect(applicationFiltersSchema.parse({ status: "bogus" })).toEqual({});
  });

  it("drops a blank search", () => {
    expect(applicationFiltersSchema.parse({ q: "   " })).toEqual({});
  });

  it("drops a search over 100 characters", () => {
    expect(applicationFiltersSchema.parse({ q: "a".repeat(101) })).toEqual({});
  });

  it("drops repeated query params (arrays)", () => {
    expect(applicationFiltersSchema.parse({ status: ["APPLIED", "OFFER"], q: ["a", "b"] })).toEqual(
      {},
    );
  });
});

describe("applicationIdSchema", () => {
  it("accepts a cuid", () => {
    expect(applicationIdSchema.safeParse("cmabc123def456ghi789jkl0").success).toBe(true);
  });

  it("rejects empty and malformed ids", () => {
    expect(applicationIdSchema.safeParse("").success).toBe(false);
    expect(applicationIdSchema.safeParse("not-an-id").success).toBe(false);
  });
});
