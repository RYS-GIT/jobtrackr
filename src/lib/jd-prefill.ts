import type { JdParsed } from "./schemas";

type PrefillField = "company" | "role";

export type PrefillResult = {
  company: string;
  role: string;
  aiSuggested: PrefillField[];
};

function pick(current: string, suggested: string, previous: string | undefined) {
  const untouched = current.trim() === "" || current.trim() === previous?.trim();
  const value = untouched && suggested !== "" ? suggested : current;
  return { value, isAi: suggested !== "" && value === suggested };
}

/**
 * Merge a fresh parse into what is already in the form. The user's own edits win: a field is
 * overwritten only when it is blank or still holds the previous AI suggestion.
 */
export function mergePrefill(
  current: { company: string; role: string },
  data: JdParsed,
  previous?: JdParsed,
): PrefillResult {
  const company = pick(current.company, data.company, previous?.company);
  const role = pick(current.role, data.role, previous?.role);
  const aiSuggested: PrefillField[] = [];
  if (company.isAi) aiSuggested.push("company");
  if (role.isAi) aiSuggested.push("role");
  return { company: company.value, role: role.value, aiSuggested };
}
