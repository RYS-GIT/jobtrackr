"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  applicationStatusSchema,
  type ApplicationFormState,
  type ApplicationStatus,
} from "@/lib/schemas";

export type ApplicationFormValues = {
  company: string;
  role: string;
  url: string;
  appliedOn: string;
  status: ApplicationStatus;
  jdText: string;
  notes: string;
};

type ApplicationFormProps = {
  action: (prev: ApplicationFormState, formData: FormData) => Promise<ApplicationFormState>;
  defaultValues?: ApplicationFormValues;
  submitLabel: string;
};

const inputClass =
  "w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700";

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="mt-1 text-sm text-red-600">{messages[0]}</p>;
}

export function ApplicationForm({ action, defaultValues, submitLabel }: ApplicationFormProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.errors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Company
          <input
            name="company"
            required
            defaultValue={defaultValues?.company}
            className={`${inputClass} mt-1`}
          />
          <FieldError messages={errors.company} />
        </label>
        <label className="block text-sm font-medium">
          Role
          <input
            name="role"
            required
            defaultValue={defaultValues?.role}
            className={`${inputClass} mt-1`}
          />
          <FieldError messages={errors.role} />
        </label>
      </div>

      <label className="block text-sm font-medium">
        Job posting URL
        <input
          name="url"
          type="url"
          defaultValue={defaultValues?.url}
          className={`${inputClass} mt-1`}
        />
        <FieldError messages={errors.url} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Applied on
          <input
            name="appliedOn"
            type="date"
            defaultValue={defaultValues?.appliedOn}
            className={`${inputClass} mt-1`}
          />
          <FieldError messages={errors.appliedOn} />
        </label>
        <label className="block text-sm font-medium">
          Status
          <select
            name="status"
            defaultValue={defaultValues?.status ?? "APPLIED"}
            className={`${inputClass} mt-1`}
          >
            {applicationStatusSchema.options.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0) + status.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
          <FieldError messages={errors.status} />
        </label>
      </div>

      <label className="block text-sm font-medium">
        Job description
        <textarea
          name="jdText"
          rows={6}
          defaultValue={defaultValues?.jdText}
          className={`${inputClass} mt-1`}
        />
        <FieldError messages={errors.jdText} />
      </label>

      <label className="block text-sm font-medium">
        Notes
        <textarea
          name="notes"
          rows={3}
          defaultValue={defaultValues?.notes}
          className={`${inputClass} mt-1`}
        />
        <FieldError messages={errors.notes} />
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
        <Link href="/applications" className="text-sm text-zinc-600 hover:underline dark:text-zinc-400">
          Cancel
        </Link>
      </div>
    </form>
  );
}
