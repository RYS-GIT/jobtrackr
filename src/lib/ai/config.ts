import { aiEnvSchema } from "@/lib/schemas";

export type AiConfig = { host: string; llmModel: string; embedModel: string; ragMinScore: number };

export function getAiConfig(env: Record<string, string | undefined> = process.env): AiConfig {
  const parsed = aiEnvSchema.safeParse(env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid AI env config: ${fields}`);
  }
  return {
    host: parsed.data.OLLAMA_HOST,
    llmModel: parsed.data.LLM_MODEL,
    embedModel: parsed.data.EMBED_MODEL,
    ragMinScore: parsed.data.RAG_MIN_SCORE,
  };
}
