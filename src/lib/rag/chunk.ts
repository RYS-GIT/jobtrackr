export type ChunkOptions = { maxWords?: number; overlapWords?: number };

export const DEFAULT_CHUNK_MAX_WORDS = 250;
export const DEFAULT_CHUNK_OVERLAP_WORDS = 40;

// Pasted CVs often have no blank lines, so bullets and headings also start a new paragraph.
const BULLET_LINE = /^(?:[-*]\s|•)/;
const HEADING_LINE = /^(?=(?:.*[A-Z]){2})[A-Z0-9][A-Z0-9 &/,.'()+:-]{1,79}$/; // all caps, e.g. "STRENGTHS AND GAPS"

/**
 * Splits into paragraphs of words. A paragraph ends at a blank line, and a bullet line or an all-caps
 * heading line starts a new one (a heading is a paragraph of its own). Other lines are joined to the
 * paragraph above, so a wrapped bullet stays in one piece.
 */
function toParagraphs(text: string): string[][] {
  const paragraphs: string[][] = [];
  let current: string[] = [];
  const flush = (): void => {
    if (current.length > 0) paragraphs.push(current);
    current = [];
  };

  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (line === "") {
      flush();
      continue;
    }
    const isHeading = HEADING_LINE.test(line);
    if (isHeading || BULLET_LINE.test(line)) flush();
    current.push(...line.split(/\s+/));
    if (isHeading) flush();
  }
  flush();
  return paragraphs;
}

const SENTENCE_END = /[.!?]["')\]]?$/;

/** Word count to cut an oversize paragraph at: a sentence end in the last quarter of `room`, else `room`. */
function findCut(words: string[], room: number): number {
  const earliest = Math.max(1, Math.ceil(room * 0.75));
  for (let i = room; i >= earliest; i--) {
    if (SENTENCE_END.test(words[i - 1] ?? "")) return i;
  }
  return room;
}

/**
 * Splits text into chunks of at most `maxWords` words (overlap included). Whole paragraphs are kept
 * together where they fit; a paragraph longer than the budget is split, preferably at a sentence end.
 * Every chunk after the first starts with the last `overlapWords` words of the previous chunk.
 */
export function chunkText(text: string, options: ChunkOptions = {}): string[] {
  const maxWords = options.maxWords ?? DEFAULT_CHUNK_MAX_WORDS;
  const overlapWords = options.overlapWords ?? DEFAULT_CHUNK_OVERLAP_WORDS;
  if (!Number.isInteger(maxWords) || maxWords < 1)
    throw new RangeError("maxWords must be a positive integer");
  if (!Number.isInteger(overlapWords) || overlapWords < 0 || overlapWords >= maxWords) {
    throw new RangeError("overlapWords must be an integer in [0, maxWords)");
  }

  const chunks: string[] = [];
  let prefix: string[] = []; // overlap carried from the previous chunk
  let body: string[][] = []; // new paragraphs in the current chunk
  let bodyCount = 0;

  const flush = (): void => {
    if (bodyCount === 0) return;
    const parts = prefix.length > 0 ? [prefix, ...body] : body;
    chunks.push(parts.map((p) => p.join(" ")).join("\n\n"));
    prefix = overlapWords > 0 ? [...prefix, ...body.flat()].slice(-overlapWords) : [];
    body = [];
    bodyCount = 0;
  };

  for (const paragraph of toParagraphs(text)) {
    let rest = paragraph;
    while (rest.length > 0) {
      const room = maxWords - prefix.length - bodyCount;
      if (rest.length <= room) {
        body.push(rest);
        bodyCount += rest.length;
        break;
      }
      if (bodyCount > 0) {
        // Doesn't fit next to what we have: start a fresh chunk and try again.
        flush();
        continue;
      }
      const cut = findCut(rest, room);
      body.push(rest.slice(0, cut));
      bodyCount += cut;
      rest = rest.slice(cut);
      flush();
    }
  }
  flush();
  return chunks;
}

export type ChunkHeaderSource =
  | { kind: "APPLICATION_JD" | "APPLICATION_NOTES"; company: string; role: string }
  | { kind: "DOCUMENT"; title: string; type: "CV" | "NOTE" };

/** Keeps the header on one line and its `|` separators unambiguous. */
function clean(value: string): string {
  return value
    .replace(/[|\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** One-line context stored at the top of every chunk, so it is embedded and returned with results. */
export function buildChunkHeader(source: ChunkHeaderSource): string {
  switch (source.kind) {
    case "APPLICATION_JD":
      return `Company: ${clean(source.company)} | Role: ${clean(source.role)} | Source: JD`;
    case "APPLICATION_NOTES":
      return `Company: ${clean(source.company)} | Role: ${clean(source.role)} | Source: my notes`;
    case "DOCUMENT":
      return `Document: ${clean(source.title)} | Type: ${source.type === "CV" ? "CV" : "Note"}`;
  }
}

export function withHeader(header: string, chunks: string[]): string[] {
  return chunks.map((chunk) => `${header}\n\n${chunk}`);
}
