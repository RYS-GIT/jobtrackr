// Build fails if a Client Component imports this module. Scripts must run with `--conditions=react-server`.
import "server-only";
import { Ollama, type GenerateRequest, type GenerateResponse } from "ollama";
import { z } from "zod";
import { llmOptionsSchema } from "@/lib/schemas";
import { getAiConfig } from "./config";
import { DEFAULT_NUM_PREDICT, DEFAULT_TIMEOUT_MS, MAX_ATTEMPTS } from "./defaults";
import { LlmJsonError, LlmUnavailableError } from "./errors";

export { DEFAULT_NUM_PREDICT, DEFAULT_TIMEOUT_MS } from "./defaults";
export { LlmJsonError, LlmUnavailableError } from "./errors";

export type LlmOptions = z.infer<typeof llmOptionsSchema>;

let client: Ollama | undefined;

function getClient(): Ollama {
  client ??= new Ollama({ host: getAiConfig().host });
  return client;
}

async function generate(
  request: GenerateRequest & { stream: false },
  deadline: number,
  totalMs: number,
): Promise<GenerateResponse> {
  const client = getClient();
  const remaining = deadline - Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${totalMs}ms`)), Math.max(remaining, 0));
  });
  try {
    return await Promise.race([client.generate(request), timeout]);
  } catch (err) {
    throw new LlmUnavailableError(request.model, err);
  } finally {
    clearTimeout(timer);
  }
}

export async function complete(prompt: string, rawOpts: LlmOptions = {}): Promise<string> {
  const opts = llmOptionsSchema.parse(rawOpts);
  const totalMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const res = await generate(
    {
      model: getAiConfig().llmModel,
      prompt,
      stream: false,
      options: { num_predict: opts.numPredict ?? DEFAULT_NUM_PREDICT },
    },
    Date.now() + totalMs,
    totalMs,
  );
  return res.response ?? "";
}

export async function completeJson<T extends z.ZodType>(
  schema: T,
  prompt: string,
  rawOpts: LlmOptions = {},
): Promise<z.infer<T>> {
  const opts = llmOptionsSchema.parse(rawOpts);
  // One deadline for all attempts, so the retry cannot double the wait.
  const totalMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const deadline = Date.now() + totalMs;
  const format = z.toJSONSchema(schema);
  let raw = "";
  let issues = "";

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const res = await generate(
      {
        model: getAiConfig().llmModel,
        prompt:
          attempt === 1 ? prompt : `${prompt}\n\nYour previous reply was invalid (${issues}). Return only valid JSON.`,
        stream: false,
        format,
        options: { num_predict: opts.numPredict ?? DEFAULT_NUM_PREDICT, temperature: 0 },
      },
      deadline,
      totalMs,
    );
    raw = res.response ?? "";

    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      issues =
        res.done_reason === "length"
          ? "output was truncated by num_predict; raise numPredict"
          : "response was not parseable JSON";
      continue;
    }
    const parsed = schema.safeParse(json);
    if (parsed.success) return parsed.data;
    issues = parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
  }

  throw new LlmJsonError(raw, issues);
}
