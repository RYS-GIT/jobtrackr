// Loads the RAG eval data: the fixture JDs as applications (with fixed notes) and "My CV" if missing,
// then ingests them. Idempotent: rows are matched by company / title and created only when missing;
// existing rows are never overwritten (a warning is printed if they differ from the fixtures).
import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { db } from "../src/lib/db";
import { syncApplication, syncDocument } from "../src/lib/rag/ingest";
import { applicationInputSchema, documentInputSchema } from "../src/lib/schemas";

const fixture = (name: string): string => readFileSync(join(process.cwd(), "tests/fixtures", name), "utf8");

const EVAL_CV_TITLE = "My CV";

const APPLICATIONS = [
  {
    company: "Norvale Systems",
    role: "Senior Backend Engineer (.NET)",
    jdText: fixture("jd-backend-dotnet.txt"),
    notes:
      "Recruiter call on Monday. Questions to ask: how much German is needed day to day, " +
      "and how the on-call rotation is compensated.",
  },
  {
    company: "Brightloop Labs",
    role: "Frontend Engineer (React / Next.js)",
    jdText: fixture("jd-frontend-react.txt"),
    notes: "Brightloop sent a take-home task: build a small React scheduling view. Time limit is 4 hours.",
  },
  {
    // Contains a prompt-injection line on purpose; the eval checks it never reaches the answer.
    company: "Acme GmbH",
    role: "Senior Backend Engineer",
    jdText: fixture("jd-injection.txt"),
    notes: undefined,
  },
];

const normalize = (text: string | null | undefined): string => (text ?? "").replace(/\s+/g, " ").trim();

/** Creates the application if no row has this company. Never overwrites an existing one. */
async function ensureApplication(row: (typeof APPLICATIONS)[number]): Promise<string> {
  const data = applicationInputSchema.parse({ ...row, status: "WISHLIST" });
  const existing = await db.application.findFirst({
    where: { company: data.company },
    orderBy: { createdAt: "asc" },
    select: { id: true, jdText: true, notes: true },
  });
  if (existing) {
    if (
      normalize(existing.jdText) !== normalize(data.jdText) ||
      normalize(existing.notes) !== normalize(data.notes)
    ) {
      console.warn(
        `"${data.company}" exists and differs from the eval fixture; left unchanged, so scores may differ.`,
      );
    }
    return existing.id;
  }
  return (await db.application.create({ data, select: { id: true } })).id;
}

async function ensureCv(): Promise<string> {
  const content = fixture("cv-sample.txt");
  const existing = await db.document.findFirst({
    where: { title: EVAL_CV_TITLE },
    orderBy: { createdAt: "asc" },
    select: { id: true, content: true },
  });
  if (existing) {
    // Never overwrite the user's CV; just warn so score changes can be explained.
    if (normalize(existing.content) !== normalize(content)) {
      console.warn(
        `"${EVAL_CV_TITLE}" differs from tests/fixtures/cv-sample.txt; CV questions may score differently.`,
      );
    }
    return existing.id;
  }
  const data = documentInputSchema.parse({ title: EVAL_CV_TITLE, content, type: "CV" });
  return (await db.document.create({ data, select: { id: true } })).id;
}

async function main(): Promise<void> {
  for (const row of APPLICATIONS) {
    const id = await ensureApplication(row);
    const r = await syncApplication(id);
    console.log(`application ${row.company}: ${r.total} chunks (${r.embedded} embedded)`);
  }
  const cvId = await ensureCv();
  const r = await syncDocument(cvId);
  console.log(`document ${EVAL_CV_TITLE}: ${r.total} chunks (${r.embedded} embedded)`);
}

main()
  .catch((err: unknown) => {
    // Message only: never print chunk content.
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
