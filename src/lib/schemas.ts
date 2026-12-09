import { z } from "zod";
import { EMBED_DIM } from "@/lib/ai/defaults";

const blankEnvToUndefined = (v: unknown): unknown => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const aiEnvSchema = z.object({
  OLLAMA_HOST: z.preprocess(blankEnvToUndefined, z.url().default("http://127.0.0.1:11434")),
  LLM_MODEL: z.string().trim().min(1),
  EMBED_MODEL: z.preprocess(blankEnvToUndefined, z.string().trim().min(1).default("nomic-embed-text")),
});

export const llmOptionsSchema = z.object({
  numPredict: z.number().int().positive().optional(),
  timeoutMs: z.number().int().positive().optional(),
});

export const embedOptionsSchema = z.object({
  timeoutMs: z.number().int().positive().optional(),
});

/** Ollama embed output: one finite 768-dim vector per input. */
export const embeddingsSchema = z.array(z.array(z.number()).length(EMBED_DIM));

export const applicationStatusSchema = z.enum([
  "WISHLIST",
  "APPLIED",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
]);

export type ApplicationStatus = z.infer<typeof applicationStatusSchema>;

// Empty form inputs arrive as "" — treat blank strings as "not provided".
function blankToUndefined(value: unknown): unknown {
  return typeof value === "string" && value.trim() === "" ? undefined : value;
}

export const JD_TEXT_MIN_CHARS = 20;
export const JD_TEXT_MAX_CHARS = 20_000;

/** Pasted JD text sent to the parser. */
export const jdTextInputSchema = z
  .string()
  .trim()
  .min(JD_TEXT_MIN_CHARS, "Paste a longer job description")
  .max(JD_TEXT_MAX_CHARS, "Job description is too long");

const skillListSchema = z.array(z.string().trim().min(1).max(80)).max(25);

/** LLM output of the JD parser; re-validated when saved from the (client-controlled) form. */
export const jdParsedSchema = z.object({
  company: z.string().trim().max(200),
  role: z.string().trim().max(200),
  location: z.string().trim().max(200).nullable(),
  seniority: z.string().trim().max(100).nullable(),
  requiredSkills: skillListSchema,
  niceToHaveSkills: skillListSchema,
});

export type JdParsed = z.infer<typeof jdParsedSchema>;

export type JdParseResult = { ok: true; data: JdParsed } | { ok: false; message: string };

export const JD_PARSED_MAX_CHARS = 10_000;

// Hidden form field holding JSON. Oversized or malformed JSON is passed through as the raw
// string so the object schema rejects it.
function parseJsonField(value: unknown): unknown {
  const blank = blankToUndefined(value);
  if (typeof blank !== "string" || blank.length > JD_PARSED_MAX_CHARS) return blank;
  try {
    return JSON.parse(blank);
  } catch {
    return blank;
  }
}

export const applicationInputSchema = z.object({
  company: z.string().trim().min(1, "Company is required"),
  role: z.string().trim().min(1, "Role is required"),
  url: z.preprocess(blankToUndefined, z.url("Enter a valid URL").optional()),
  appliedOn: z.preprocess(blankToUndefined, z.coerce.date("Enter a valid date").optional()),
  status: applicationStatusSchema.default("APPLIED"),
  jdText: z.preprocess(blankToUndefined, z.string().trim().optional()),
  notes: z.preprocess(blankToUndefined, z.string().trim().optional()),
  jdParsed: z.preprocess(parseJsonField, jdParsedSchema.optional()),
});

export type ApplicationInput = z.infer<typeof applicationInputSchema>;

// List filters come from the URL. Invalid values are dropped (catch → undefined)
// so a bad link shows the unfiltered list instead of an error.
export const applicationFiltersSchema = z.object({
  status: applicationStatusSchema.optional().catch(undefined),
  q: z
    .preprocess(blankToUndefined, z.string().trim().max(100).optional())
    .catch(undefined),
});

export type ApplicationFilters = z.infer<typeof applicationFiltersSchema>;

export const applicationIdSchema = z.cuid();

export type ApplicationFormState = {
  errors?: Partial<Record<keyof ApplicationInput, string[]>>;
  message?: string;
};

export const documentTypeSchema = z.enum(["CV", "NOTE"]);

export type DocumentType = z.infer<typeof documentTypeSchema>;

export const DOCUMENT_TITLE_MAX_CHARS = 200;
export const DOCUMENT_CONTENT_MAX_CHARS = 50_000;

export const documentInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(DOCUMENT_TITLE_MAX_CHARS, "Title is too long"),
  content: z
    .string()
    .trim()
    .min(1, "Content is required")
    .max(DOCUMENT_CONTENT_MAX_CHARS, "Content is too long"),
  type: documentTypeSchema.default("NOTE"),
});

export type DocumentInput = z.infer<typeof documentInputSchema>;

export const documentIdSchema = z.cuid();

export type DocumentFormState = {
  errors?: Partial<Record<keyof DocumentInput, string[]>>;
  message?: string;
};
