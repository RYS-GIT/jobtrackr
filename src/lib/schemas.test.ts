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
});
