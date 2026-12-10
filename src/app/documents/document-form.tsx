"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Select, Textarea } from "@/components/ui/field";
import {
  DOCUMENT_CONTENT_MAX_CHARS,
  DOCUMENT_TITLE_MAX_CHARS,
  type DocumentFormState,
  type DocumentType,
} from "@/lib/schemas";

export type DocumentFormValues = {
  title: string;
  type: DocumentType;
  content: string;
};

type DocumentFormProps = {
  action: (prev: DocumentFormState, formData: FormData) => Promise<DocumentFormState>;
  defaultValues?: Partial<DocumentFormValues>;
  submitLabel: string;
};

export function DocumentForm({ action, defaultValues, submitLabel }: DocumentFormProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.errors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <label className="block text-sm font-medium">
          Title
          <Input
            name="title"
            required
            maxLength={DOCUMENT_TITLE_MAX_CHARS}
            defaultValue={defaultValues?.title}
            className="mt-1"
          />
          <FieldError messages={errors.title} />
        </label>
        <label className="block text-sm font-medium">
          Type
          <Select name="type" defaultValue={defaultValues?.type ?? "NOTE"} className="mt-1">
            <option value="CV">CV</option>
            <option value="NOTE">Note</option>
          </Select>
          <FieldError messages={errors.type} />
        </label>
      </div>

      <label className="block text-sm font-medium">
        Content
        <Textarea
          name="content"
          required
          rows={18}
          maxLength={DOCUMENT_CONTENT_MAX_CHARS}
          defaultValue={defaultValues?.content}
          placeholder="Paste your CV or notes here. Separate sections with a blank line."
          className="mt-1 font-mono"
        />
        <FieldError messages={errors.content} />
      </label>

      {state.message && (
        <p aria-live="polite" className="text-sm text-on-error-soft">
          {state.message}
        </p>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Link href="/documents" className="text-sm font-medium text-muted hover:underline">
          Cancel
        </Link>
      </div>
    </form>
  );
}
