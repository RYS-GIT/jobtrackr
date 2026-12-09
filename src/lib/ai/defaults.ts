export const DEFAULT_NUM_PREDICT = 512;
export const DEFAULT_TIMEOUT_MS = 90_000;
export const MAX_ATTEMPTS = 2;

/** nomic-embed-text output size; must match the Chunk.embedding vector(768) column. */
export const EMBED_DIM = 768;
export const EMBED_BATCH_SIZE = 32;

/** Cosine similarity below which a retrieved chunk is dropped. Tune with `npm run eval:rag`. */
export const DEFAULT_RAG_MIN_SCORE = 0.45;
