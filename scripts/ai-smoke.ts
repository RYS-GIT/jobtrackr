import "dotenv/config";
import { z } from "zod";
import { getAiConfig } from "../src/lib/ai/config";
import { complete, completeJson } from "../src/lib/ai/llm";

async function main(): Promise<void> {
  const { llmModel, host } = getAiConfig();
  console.log(`Model: ${llmModel} @ ${host}`);

  let t = Date.now();
  const text = await complete("Reply with one short sentence greeting a job seeker.", { numPredict: 64 });
  console.log(`complete (${Date.now() - t}ms): ${text.trim()}`);

  t = Date.now();
  const json = await completeJson(
    z.object({ greeting: z.string() }),
    'Return JSON with a "greeting" field containing a short hello.',
    { numPredict: 128 },
  );
  console.log(`completeJson (${Date.now() - t}ms):`, json);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
