---
name: rag-eval
description: Run the RAG evaluation set and compare with the last run. Use after changing prompts, chunking, embeddings or models.
disable-model-invocation: true
context: fork
allowed-tools: Bash(npm run eval:rag) Read(evals/**)
---

1. Run `npm run eval:rag`. It writes evals/results/latest.json.
2. Compare retrieval hit rate and faithfulness with evals/results/previous.json. If previous.json does not exist (first run), report the baseline scores only and say there is nothing to compare.
3. Report: both scores before vs after, the 3 worst questions with why they failed, and one suggested fix.
4. Keep the report under 15 lines. Do not edit source files.