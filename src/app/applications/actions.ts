"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { parseJobDescription } from "@/lib/ai/jd-parser";
import { db } from "@/lib/db";
import { APPLICATION_SOURCE_TYPES, deleteSourceChunks, ingestApplication } from "@/lib/rag/ingest";
import {
  applicationIdSchema,
  applicationInputSchema,
  type ApplicationFormState,
  type JdParseResult,
} from "@/lib/schemas";

const LIST_PATH = "/applications";

export async function createApplication(
  _prev: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  const parsed = applicationInputSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }

  const { id } = await db.application.create({ data: parsed.data, select: { id: true } });
  // Runs after the response; reads the row itself and never throws.
  after(() => ingestApplication(id));

  revalidatePath(LIST_PATH);
  redirect(LIST_PATH);
}

export async function updateApplication(
  id: string,
  _prev: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  const parsedId = applicationIdSchema.safeParse(id);
  if (!parsedId.success) {
    return { message: "Invalid application id" };
  }
  const parsed = applicationInputSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }

  // jdParsed is only set on create; edits never touch it.
  const { company, role, status, url, appliedOn, jdText, notes } = parsed.data;
  const { count } = await db.application.updateMany({
    where: { id: parsedId.data },
    // null clears a field the user emptied; undefined would leave it unchanged.
    data: {
      company,
      role,
      status,
      url: url ?? null,
      jdText: jdText ?? null,
      notes: notes ?? null,
      ...(appliedOn ? { appliedOn } : {}),
    },
  });
  if (count === 0) {
    return { message: "Application not found" };
  }
  after(() => ingestApplication(parsedId.data));

  revalidatePath(LIST_PATH);
  redirect(LIST_PATH);
}

export async function parseJobDescriptionAction(jdText: unknown): Promise<JdParseResult> {
  return parseJobDescription(jdText);
}

export async function deleteApplication(id: string): Promise<void> {
  const parsedId = applicationIdSchema.safeParse(id);
  if (!parsedId.success) {
    return;
  }

  // Row first, then the chunks under the source lock; both commit together. An ingest that holds the
  // lock first is waited out and its chunks are deleted right after; one that runs later sees the row
  // gone and skips. Either way no chunks are left behind.
  await db.$transaction(async (tx) => {
    await tx.application.deleteMany({ where: { id: parsedId.data } });
    await deleteSourceChunks(tx, APPLICATION_SOURCE_TYPES, parsedId.data);
  });

  revalidatePath(LIST_PATH);
}
