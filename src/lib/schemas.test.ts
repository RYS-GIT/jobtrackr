import { describe, expect, it } from "vitest";
import { applicationFiltersSchema, applicationIdSchema, applicationInputSchema } from "./schemas";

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
