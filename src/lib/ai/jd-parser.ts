// Build fails if a Client Component imports this module (it would pull in the Ollama client).
import "server-only";
import { jdParsedSchema, jdTextInputSchema, type JdParseResult } from "@/lib/schemas";
import { completeJson, LlmJsonError, LlmUnavailableError } from "./llm";
import { buildJdParserPrompt, JD_PARSER_NUM_PREDICT } from "./prompts/jd-parser";

export const JD_UNAVAILABLE_MESSAGE =
  "Couldn't reach the local AI. Is Ollama running? You can still fill the form by hand.";
export const JD_UNREADABLE_MESSAGE =
  "Couldn't read that job description. Try again or fill the form by hand.";
const JD_UNKNOWN_ERROR_MESSAGE = "Something went wrong while parsing. You can still fill the form by hand.";

export async function parseJobDescription(input: unknown): Promise<JdParseResult> {
  const text = jdTextInputSchema.safeParse(input);
  if (!text.success) {
    return { ok: false, message: text.error.issues[0]?.message ?? "Invalid job description" };
  }

  try {
    const data = await completeJson(jdParsedSchema, buildJdParserPrompt(text.data), {
      numPredict: JD_PARSER_NUM_PREDICT,
    });
    return { ok: true, data };
  } catch (err) {
    // Never echo the error text: it can contain the JD or raw model output.
    if (err instanceof LlmUnavailableError) return { ok: false, message: JD_UNAVAILABLE_MESSAGE };
    if (err instanceof LlmJsonError) return { ok: false, message: JD_UNREADABLE_MESSAGE };
    console.error("JD parse failed:", err instanceof Error ? err.name : "unknown error");
    return { ok: false, message: JD_UNKNOWN_ERROR_MESSAGE };
  }
}
