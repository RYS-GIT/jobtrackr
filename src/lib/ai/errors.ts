import { MAX_ATTEMPTS } from "./defaults";

const RAW_PREVIEW_CHARS = 200;

export class LlmUnavailableError extends Error {
  constructor(model: string, cause: unknown) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(
      `Ollama request failed for model "${model}" (is \`ollama serve\` running and the model pulled?): ${detail}`,
    );
    this.name = "LlmUnavailableError";
  }
}

export class EmbeddingShapeError extends Error {
  constructor(model: string, issues: string) {
    super(`Embedding model "${model}" returned an unexpected shape: ${issues}`);
    this.name = "EmbeddingShapeError";
  }
}

// Never log or show `raw` to users: prompts contain resume/JD text. It is truncated for that reason.
export class LlmJsonError extends Error {
  readonly raw: string;
  readonly issues: string;

  constructor(raw: string, issues: string) {
    super(`LLM did not return valid JSON after ${MAX_ATTEMPTS} attempts: ${issues}`);
    this.name = "LlmJsonError";
    this.raw = raw.slice(0, RAW_PREVIEW_CHARS);
    this.issues = issues;
  }
}
