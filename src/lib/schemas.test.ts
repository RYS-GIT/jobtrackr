import { describe, expect, it } from "vitest";
import { applicationInputSchema } from "./schemas";

describe("applicationInputSchema", () => {
  it("accepts valid input and defaults status", () => {
    const parsed = applicationInputSchema.parse({ company: "Acme", role: "Dev" });
    expect(parsed.status).toBe("APPLIED");
  });

  it("rejects empty company", () => {
    expect(applicationInputSchema.safeParse({ company: " ", role: "Dev" }).success).toBe(false);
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
});
