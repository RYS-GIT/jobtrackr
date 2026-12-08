import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { applicationInputSchema, type ApplicationInput } from "../src/lib/schemas";

const rows: ApplicationInput[] = [
  {
    company: "Northwind Labs",
    role: "Frontend Engineer",
    url: "https://northwind.example/careers/frontend-engineer",
    appliedOn: new Date("2026-11-03"),
    status: "APPLIED",
    jdText:
      "Build and maintain our React/TypeScript dashboard. 3+ years of frontend experience, strong testing habits.",
    notes: "Referred by a former colleague.",
  },
  {
    company: "Globex",
    role: "Full-Stack Developer",
    url: "https://globex.example/jobs/4821",
    appliedOn: new Date("2026-10-21"),
    status: "INTERVIEW",
    jdText:
      "Own features end to end across Next.js and Postgres. Comfortable with Prisma, REST and CI pipelines.",
    notes: "Technical round on Thursday; review system design basics.",
  },
  {
    company: "Initech",
    role: "Backend Engineer",
    url: "https://initech.example/careers/backend",
    appliedOn: new Date("2026-09-15"),
    status: "REJECTED",
    jdText: "Design Node.js services and APIs. Experience with queues and observability is a plus.",
    notes: "Rejected after the phone screen.",
  },
  {
    company: "Umbrella Software",
    role: "Software Engineer II",
    url: "https://umbrella.example/jobs/se2",
    appliedOn: new Date("2026-11-18"),
    status: "OFFER",
    jdText:
      "Work on internal tooling in TypeScript. Collaborate with product and design in a small team.",
    notes: "Offer received; deadline to respond is next Friday.",
  },
  {
    company: "Hooli",
    role: "AI Application Engineer",
    url: "https://hooli.example/careers/ai-app-engineer",
    appliedOn: new Date("2026-12-01"),
    status: "WISHLIST",
    jdText:
      "Build retrieval-augmented features using local LLMs and vector search. pgvector experience preferred.",
    notes: "Tailor the CV before applying.",
  },
];

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const data = rows.map((row) => applicationInputSchema.parse(row));
    await db.application.deleteMany();
    const result = await db.application.createMany({ data });
    console.log(`Seeded ${result.count} applications`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
