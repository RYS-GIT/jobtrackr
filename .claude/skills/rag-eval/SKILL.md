---
name: rag-eval
description: Run the RAG evaluation set and compare with the last run. Use after changing prompts, chunking, embeddings or models.
disable-model-invocation: true
context: fork
allowed-tools: Bash(npm run eval:rag) Read(evals/**)
---

1. Run `npm run eval:rag`. It writes evals/results/latest.json.
2. Compare the four summary metrics (hitRate, keywordRate, citationRate, refusalRate) plus falseRefusals and forbiddenHits with evals/results/previous.json; note any change in `chunks` (chunk counts) or `minScore` that could explain a difference. If previous.json does not exist (first run), report the baseline scores only and say there is nothing to compare.
3. Report: the metrics before vs after, the top-score ranges (answerable vs unanswerable) against the threshold, the 3 worst questions with why they failed, and one suggested fix.
4. Keep the report under 15 lines. Do not edit source files.