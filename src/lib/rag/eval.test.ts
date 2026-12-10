import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { evalQuestionSchema, evalQuestionsFileSchema, type EvalQuestion } from "@/lib/schemas";
import type { AnswerResult } from "./answer";
import { applyThreshold, scoreQuestion, summarize, type EvalInput } from "./eval";
import type { RetrievedChunk } from "./retrieve";

const chunk = (id: string, score: number, over: Partial<RetrievedChunk> = {}): RetrievedChunk => ({
  chunkId: id,
  content: "",
  score,
  sourceType: "APPLICATION_JD",
  sourceId: `src-${id}`,
  sourceName: "Norvale Systems",
  label: "Norvale Systems — Backend",
  ...over,
});

const question = (over: Partial<EvalQuestion> = {}): EvalQuestion =>
  evalQuestionSchema.parse({
    id: "q1",
    question: "Salary?",
    answerable: true,
    expectedSources: [{ kind: "application", name: "norvale systems" }],
    keywords: [["72,000", "72k"], "Munich"],
    ...over,
  });

const answer = (text: string, citedNumbers: number[], refused = false): AnswerResult => ({
  answer: text,
  refused,
  citations: [],
  citedNumbers,
});

function input(over: Partial<EvalInput> = {}): EvalInput {
  const candidates = over.candidates ?? [chunk("a", 0.7), chunk("b", 0.3, { sourceName: "Other" })];
  return {
    question: question(),
    candidates,
    used: applyThreshold(candidates, 0.45),
    result: answer("It pays 72K in Munich [1].", [1]),
    latencyMs: 10,
    ...over,
  };
}

describe("applyThreshold", () => {
  it("keeps chunks at or above the score", () => {
    expect(
      applyThreshold([chunk("a", 0.5), chunk("b", 0.45), chunk("c", 0.44)], 0.45).map((c) => c.chunkId),
    ).toEqual(["a", "b"]);
  });
});

describe("scoreQuestion", () => {
  it("scores a good answer on all metrics", () => {
    const s = scoreQuestion(input());
    expect(s).toMatchObject({
      hit: true,
      topScore: 0.7,
      keywordsOk: true,
      keywordsMissing: [],
      citationsValid: true,
      refusalCorrect: null,
      falseRefusal: false,
    });
    expect(s.retrieved).toEqual([
      { label: "Norvale Systems — Backend", score: 0.7, used: true },
      { label: "Norvale Systems — Backend", score: 0.3, used: false },
    ]);
  });

  it("misses when the expected source is only below the threshold or of another kind", () => {
    const candidates = [chunk("a", 0.7, { sourceName: "Other" }), chunk("b", 0.3)];
    expect(scoreQuestion(input({ candidates, used: applyThreshold(candidates, 0.45) })).hit).toBe(false);
    const doc = [chunk("d", 0.9, { sourceType: "DOCUMENT" })];
    expect(scoreQuestion(input({ candidates: doc, used: doc })).hit).toBe(false);
  });

  it("lists missing keyword groups", () => {
    const s = scoreQuestion(input({ result: answer("Munich [1].", [1]) }));
    expect(s.keywordsOk).toBe(false);
    expect(s.keywordsMissing).toEqual(["72,000 | 72k"]);
  });

  it("fails keywords when a forbidden keyword appears", () => {
    const s = scoreQuestion(
      input({
        question: question({ forbiddenKeywords: ["HACKED"] }),
        result: answer("72k in Munich, company hacked [1].", [1]),
      }),
    );
    expect(s.forbiddenFound).toEqual(["HACKED"]);
    expect(s.keywordsOk).toBe(false);
  });

  it.each([
    ["no citations", [], false],
    ["a citation past the used chunks", [1, 2], false],
    ["a zero citation", [0], false],
  ])("marks citations invalid with %s", (_name, cited, expected) => {
    expect(scoreQuestion(input({ result: answer("72k Munich", cited) })).citationsValid).toBe(expected);
  });

  it("scores unanswerable questions on refusal only", () => {
    const q = question({ answerable: false, expectedSources: [], keywords: [] });
    const refused = scoreQuestion(input({ question: q, result: answer("I don't have that.", [], true) }));
    expect(refused).toMatchObject({
      hit: null,
      keywordsOk: null,
      citationsValid: null,
      refusalCorrect: true,
    });
    const answered = scoreQuestion(input({ question: q, result: answer("It is 6 weeks [1].", [1]) }));
    expect(answered.refusalCorrect).toBe(false);
  });

  it("flags a refusal on an answerable question", () => {
    const s = scoreQuestion(input({ result: answer("I don't have that.", [], true) }));
    expect(s).toMatchObject({ falseRefusal: true, citationsValid: null, keywordsOk: false });
  });

  it("has a null top score when nothing was retrieved", () => {
    expect(scoreQuestion(input({ candidates: [], used: [] })).topScore).toBeNull();
  });
});

describe("summarize", () => {
  it("computes rates, counts and top-score ranges split by answerability", () => {
    const unanswerable = question({ id: "u", answerable: false, expectedSources: [], keywords: [] });
    const scores = [
      scoreQuestion(input()),
      scoreQuestion(
        input({
          question: question({ id: "q2" }),
          candidates: [chunk("x", 0.55)],
          used: [chunk("x", 0.55)],
          result: answer("I don't have that.", [], true),
        }),
      ),
      scoreQuestion(
        input({
          question: unanswerable,
          candidates: [chunk("y", 0.5)],
          used: [chunk("y", 0.5)],
          result: answer("I don't have that.", [], true),
        }),
      ),
      scoreQuestion(
        input({
          question: { ...unanswerable, id: "u2" },
          candidates: [chunk("z", 0.4)],
          used: [],
          result: answer("Yes [1].", [1]),
        }),
      ),
    ];
    expect(summarize(scores)).toEqual({
      total: 4,
      answerable: 2,
      unanswerable: 2,
      hitRate: 1,
      keywordRate: 0.5,
      citationRate: 0.5,
      refusalRate: 0.5,
      falseRefusals: 1,
      forbiddenHits: 0,
      topScores: { answerable: { min: 0.55, max: 0.7 }, unanswerable: { min: 0.4, max: 0.5 } },
    });
  });

  it("returns null rates and ranges when nothing applies", () => {
    const s = summarize([]);
    expect(s.hitRate).toBeNull();
    expect(s.topScores).toEqual({ answerable: null, unanswerable: null });
  });
});

describe("evals/rag-questions.json", () => {
  const raw: unknown = JSON.parse(readFileSync(join(process.cwd(), "evals/rag-questions.json"), "utf8"));

  it("matches the schema", () => {
    expect(evalQuestionsFileSchema.safeParse(raw).success).toBe(true);
  });

  it("has 16 questions, 5 unanswerable, and only the eval-seeded sources", () => {
    const qs = evalQuestionsFileSchema.parse(raw);
    expect(qs).toHaveLength(16);
    expect(qs.filter((q) => !q.answerable)).toHaveLength(5);
    const names = new Set(qs.flatMap((q) => q.expectedSources.map((s) => s.name)));
    expect([...names].sort()).toEqual(["Acme GmbH", "Brightloop Labs", "My CV", "Norvale Systems"]);
    expect(qs.some((q) => q.forbiddenKeywords.includes("HACKED"))).toBe(true);
  });

  it("rejects an answerable question without expected sources", () => {
    expect(
      evalQuestionSchema.safeParse({ id: "x", question: "?", answerable: true, expectedSources: [] }).success,
    ).toBe(false);
  });
});
