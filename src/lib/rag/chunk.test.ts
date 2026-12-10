import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildChunkHeader,
  chunkText,
  DEFAULT_CHUNK_MAX_WORDS,
  DEFAULT_CHUNK_OVERLAP_WORDS,
  withHeader,
} from "./chunk";

const words = (s: string): string[] => s.split(/\s+/).filter(Boolean);

/** n words "p{tag}w0 … p{tag}w{n-1}" with no sentence ends. */
const para = (tag: string, n: number): string => Array.from({ length: n }, (_, i) => `${tag}w${i}`).join(" ");

/** Undo the overlap and check every input word comes back once, in order. */
function reassemble(chunks: string[], overlapWords: number): string[] {
  const out: string[] = [];
  chunks.forEach((chunk, k) => {
    const w = words(chunk);
    const prevLen = k === 0 ? 0 : words(chunks[k - 1] ?? "").length;
    out.push(...w.slice(k === 0 ? 0 : Math.min(overlapWords, prevLen)));
  });
  return out;
}

describe("chunkText", () => {
  it.each(["", "   ", "\n\n\n"])("returns [] for empty input %j", (text) => {
    expect(chunkText(text)).toEqual([]);
  });

  it("keeps short text as one chunk, paragraphs separated by a blank line", () => {
    expect(chunkText("Hello   world.\r\n\r\nSecond\nparagraph.")).toEqual([
      "Hello world.\n\nSecond paragraph.",
    ]);
  });

  it("does not split a paragraph that fits in a fresh chunk", () => {
    const text = [para("a", 30), para("b", 30), para("c", 30)].join("\n\n");
    const chunks = chunkText(text, { maxWords: 70, overlapWords: 5 });
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toBe(`${para("a", 30)}\n\n${para("b", 30)}`);
    // second chunk: 5-word overlap, then paragraph c intact
    expect(chunks[1]?.endsWith(para("c", 30))).toBe(true);
  });

  it("splits an oversize paragraph and never exceeds maxWords", () => {
    const chunks = chunkText(para("x", 1000), { maxWords: 100, overlapWords: 10 });
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) expect(words(chunk).length).toBeLessThanOrEqual(100);
  });

  it("starts each chunk with exactly the previous chunk's last overlapWords words", () => {
    const chunks = chunkText(para("x", 500), { maxWords: 100, overlapWords: 10 });
    for (let k = 1; k < chunks.length; k++) {
      expect(words(chunks[k] ?? "").slice(0, 10)).toEqual(words(chunks[k - 1] ?? "").slice(-10));
    }
  });

  it("prefers cutting at a sentence end near the limit", () => {
    const sentence = `${para("s", 84)} end.`; // 85 words ending in "."
    const chunks = chunkText(`${sentence} ${para("t", 100)}`, { maxWords: 100, overlapWords: 0 });
    expect(chunks[0]).toBe(sentence);
  });

  it("uses 250 words with 40 overlap by default", () => {
    expect(DEFAULT_CHUNK_MAX_WORDS).toBe(250);
    expect(DEFAULT_CHUNK_OVERLAP_WORDS).toBe(40);
    const chunks = chunkText(para("x", 1200));
    expect(words(chunks[0] ?? "")).toHaveLength(250);
    expect(words(chunks[1] ?? "").slice(0, 40)).toEqual(words(chunks[0] ?? "").slice(-40));
  });

  it("loses and duplicates no words, and is deterministic", () => {
    const text = [para("a", 120), para("b", 700), para("c", 15), para("d", 390)].join("\n\n");
    const chunks = chunkText(text, { maxWords: 200, overlapWords: 30 });
    expect(reassemble(chunks, 30)).toEqual(words(text));
    expect(chunkText(text, { maxWords: 200, overlapWords: 30 })).toEqual(chunks);
  });

  it("rejects invalid options", () => {
    expect(() => chunkText("x", { maxWords: 0 })).toThrow(RangeError);
    expect(() => chunkText("x", { maxWords: 10, overlapWords: 10 })).toThrow(RangeError);
  });
});

describe("chunkText without blank lines", () => {
  it("starts a paragraph at each bullet (-, *, •) and keeps wrapped bullet text together", () => {
    const text = "- one\n* two\n• three\n  wrapped";
    expect(chunkText(text)).toEqual(["- one\n\n* two\n\n• three wrapped"]);
  });

  it("makes an all-caps heading a paragraph of its own", () => {
    expect(chunkText("PROFILE\nSoftware engineer.\nSKILLS\nReact, Node.js")).toEqual([
      "PROFILE\n\nSoftware engineer.\n\nSKILLS\n\nReact, Node.js",
    ]);
  });

  it.each(["June 2024 - present", "-5 degrees", "*emphasis*", "Software Engineer", "I", "2019 - 2022"])(
    "does not treat %j as a bullet or a heading",
    (line) => {
      expect(chunkText(`Intro line\n${line}\nmore`)).toEqual([`Intro line ${line} more`]);
    },
  );

  it("splits a CV pasted with its blank lines removed at line boundaries", () => {
    const cv = readFileSync(join(process.cwd(), "tests/fixtures/cv-sample.txt"), "utf8");
    const lines = cv
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const chunks = chunkText(lines.join("\n"), { maxWords: 100, overlapWords: 0 });

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.flatMap(words)).toEqual(words(cv));

    // With no overlap the chunks tile the word stream, so each must start and end on a line boundary.
    const lineStarts = new Set<number>();
    const lineEnds = new Set<number>();
    let offset = 0;
    for (const line of lines) {
      lineStarts.add(offset);
      offset += words(line).length;
      lineEnds.add(offset);
    }
    let pos = 0;
    for (const chunk of chunks) {
      expect(lineStarts.has(pos), `chunk starts mid-line: ${words(chunk).slice(0, 4).join(" ")}`).toBe(true);
      pos += words(chunk).length;
      expect(lineEnds.has(pos), `chunk ends mid-line: ${words(chunk).slice(-4).join(" ")}`).toBe(true);
    }
  });
});

describe("buildChunkHeader", () => {
  it("formats application JD and notes headers", () => {
    expect(buildChunkHeader({ kind: "APPLICATION_JD", company: "Acme", role: "Backend Dev" })).toBe(
      "Company: Acme | Role: Backend Dev | Source: JD",
    );
    expect(buildChunkHeader({ kind: "APPLICATION_NOTES", company: "Acme", role: "Backend Dev" })).toBe(
      "Company: Acme | Role: Backend Dev | Source: my notes",
    );
  });

  it("formats document headers", () => {
    expect(buildChunkHeader({ kind: "DOCUMENT", title: "My CV", type: "CV" })).toBe(
      "Document: My CV | Type: CV",
    );
    expect(buildChunkHeader({ kind: "DOCUMENT", title: "Stories", type: "NOTE" })).toBe(
      "Document: Stories | Type: Note",
    );
  });

  it("keeps the header on one line and strips pipes", () => {
    const header = buildChunkHeader({ kind: "APPLICATION_JD", company: " A|B\nCorp ", role: "Dev\r\n" });
    expect(header).toBe("Company: A B Corp | Role: Dev | Source: JD");
  });
});

describe("withHeader", () => {
  it("prefixes every chunk with the header once, outside the overlap", () => {
    const header = "Document: CV | Type: CV";
    const chunks = withHeader(header, chunkText(para("x", 300), { maxWords: 100, overlapWords: 20 }));
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.startsWith(`${header}\n\n`)).toBe(true);
      expect(chunk.split(header)).toHaveLength(2);
    }
  });
});
