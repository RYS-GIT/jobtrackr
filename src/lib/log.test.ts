import { describe, expect, it } from "vitest";
import { errorSummary, MAX_LOGGED_ERROR_CHARS } from "./log";

describe("errorSummary", () => {
  it("returns an Error's message", () => {
    expect(errorSummary(new Error("db down"))).toBe("db down");
  });

  it("stringifies non-Error values", () => {
    expect(errorSummary("boom")).toBe("boom");
    expect(errorSummary(42)).toBe("42");
  });

  it("caps long messages so echoed query parameters are cut off", () => {
    const err = new Error(`insert failed: ${"secret CV text ".repeat(50)}`);
    expect(errorSummary(err)).toHaveLength(MAX_LOGGED_ERROR_CHARS);
  });
});
