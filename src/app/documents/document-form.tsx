"use client";

import Link from "next/link";
import { useActionState } from "react";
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

const inputClass =
  "w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700";

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="mt-1 text-sm text-red-600">{messages[0]}</p>;
}

export function DocumentForm({ action, defaultValues, submitLabel }: DocumentFormProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.errors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <label className="block text-sm font-medium">
          Title
          <input
            name="title"
            required
            maxLength={DOCUMENT_TITLE_MAX_CHARS}
            defaultValue={defaultValues?.title}
            className={`${inputClass} mt-1`}
          />
          <FieldError messages={errors.title} />
        </label>
        <label className="block text-sm font-medium">
          Type
          <select name="type" defaultValue={defaultValues?.type ?? "NOTE"} className={`${inputClass} mt-1`}>
            <option value="CV">CV</option>
            <option value="NOTE">Note</option>
          </select>
          <FieldError messages={errors.type} />
        </label>
      </div>

      <label className="block text-sm font-medium">
        Content
        <textarea
          name="content"
          required
          rows={18}
          maxLength={DOCUMENT_CONTENT_MAX_CHARS}
          defaultValue={defaultValues?.content}
          placeholder="Paste your CV or notes here. Separate sections with a blank line."
          className={`${inputClass} mt-1 font-mono`}
        />
        <FieldError messages={errors.content} />
      </label>

      {state.message && (
        <p aria-live="polite" className="text-sm text-red-600">
          {state.message}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {pending ? "Saving…" : submitLabel}
        </button>
        <Link href="/documents" className="text-sm text-zinc-600 hover:underline dark:text-zinc-400">
          Cancel
        </Link>
      </div>
    </form>
  );
}
