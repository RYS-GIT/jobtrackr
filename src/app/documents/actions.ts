"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { ChunkSourceType } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { deleteSourceChunks, ingestDocument } from "@/lib/rag/ingest";
import { documentIdSchema, documentInputSchema, type DocumentFormState } from "@/lib/schemas";

const LIST_PATH = "/documents";

export async function createDocument(_prev: DocumentFormState, formData: FormData): Promise<DocumentFormState> {
  const parsed = documentInputSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }

  const { id } = await db.document.create({ data: parsed.data, select: { id: true } });
  // Runs after the response; reads the row itself and never throws.
  after(() => ingestDocument(id));

  revalidatePath(LIST_PATH);
  redirect(LIST_PATH);
}

export async function updateDocument(
  id: string,
  _prev: DocumentFormState,
  formData: FormData,
): Promise<DocumentFormState> {
  const parsedId = documentIdSchema.safeParse(id);
  if (!parsedId.success) {
    return { message: "Invalid document id" };
  }
  const parsed = documentInputSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }

  const { count } = await db.document.updateMany({ where: { id: parsedId.data }, data: parsed.data });
  if (count === 0) {
    return { message: "Document not found" };
  }
  after(() => ingestDocument(parsedId.data));

  revalidatePath(LIST_PATH);
  redirect(LIST_PATH);
}

export async function deleteDocument(id: string): Promise<void> {
  const parsedId = documentIdSchema.safeParse(id);
  if (!parsedId.success) {
    return;
  }

  // Row first, then the chunks under the source lock; both commit together. An ingest that holds the
  // lock first is waited out and its chunks are deleted right after; one that runs later sees the row
  // gone and skips. Either way no chunks are left behind.
  await db.$transaction(async (tx) => {
    await tx.document.deleteMany({ where: { id: parsedId.data } });
    await deleteSourceChunks(tx, ChunkSourceType.DOCUMENT, parsedId.data);
  });

  revalidatePath(LIST_PATH);
}
