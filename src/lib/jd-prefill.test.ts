import { describe, expect, it } from "vitest";
import { mergePrefill } from "./jd-prefill";

const parse = (company: string, role: string) => ({
  company,
  role,
  location: null,
  seniority: null,
  requiredSkills: [],
  niceToHaveSkills: [],
});

describe("mergePrefill", () => {
  it("fills blank fields and marks them AI-suggested", () => {
    expect(mergePrefill({ company: "", role: "" }, parse("Acme", "Dev"))).toEqual({
      company: "Acme",
      role: "Dev",
      aiSuggested: ["company", "role"],
    });
  });

  it("keeps values the user typed and does not label them", () => {
    expect(mergePrefill({ company: "My Corp", role: "" }, parse("Acme", "Dev"))).toEqual({
      company: "My Corp",
      role: "Dev",
      aiSuggested: ["role"],
    });
  });

  it("replaces a previous AI suggestion the user did not touch", () => {
    const result = mergePrefill(
      { company: "Acme", role: "Dev" },
      parse("Beta", "Lead"),
      parse("Acme", "Dev"),
    );
    expect(result).toEqual({ company: "Beta", role: "Lead", aiSuggested: ["company", "role"] });
  });

  it("keeps a user edit made after the previous parse", () => {
    const result = mergePrefill(
      { company: "Acme Inc", role: "Dev" },
      parse("Beta", "Lead"),
      parse("Acme", "Dev"),
    );
    expect(result.company).toBe("Acme Inc");
    expect(result.role).toBe("Lead");
    expect(result.aiSuggested).toEqual(["role"]);
  });

  it("keeps the current value when the model found nothing", () => {
    expect(mergePrefill({ company: "Acme", role: "" }, parse("", ""))).toEqual({
      company: "Acme",
      role: "",
      aiSuggested: [],
    });
  });
});
