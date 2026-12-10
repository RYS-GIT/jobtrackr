"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Select, Textarea } from "@/components/ui/field";
import { applicationStatusSchema, type ApplicationFormState, type ApplicationStatus } from "@/lib/schemas";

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
  defaultValues?: Partial<ApplicationFormValues>;
  /** Extra values submitted as hidden inputs (validated server-side like any other field). */
  hiddenFields?: Record<string, string>;
  /** Fields pre-filled by the AI; they get an "AI-suggested" hint next to their label. */
  aiSuggested?: ReadonlyArray<keyof ApplicationFormValues>;
  submitLabel: string;
};

export const AI_SUGGESTED_LABEL = "AI-suggested, check before saving";

function AiHint({ show }: { show: boolean }) {
  if (!show) return null;
  return <span className="ml-2 text-xs font-normal text-on-warning-soft">{AI_SUGGESTED_LABEL}</span>;
}

export function ApplicationForm({
  action,
  defaultValues,
  hiddenFields,
  aiSuggested = [],
  submitLabel,
}: ApplicationFormProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.errors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {Object.entries(hiddenFields ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Company
          <AiHint show={aiSuggested.includes("company")} />
          <Input name="company" required defaultValue={defaultValues?.company} className="mt-1" />
          <FieldError messages={errors.company} />
        </label>
        <label className="block text-sm font-medium">
          Role
          <AiHint show={aiSuggested.includes("role")} />
          <Input name="role" required defaultValue={defaultValues?.role} className="mt-1" />
          <FieldError messages={errors.role} />
        </label>
      </div>

      <label className="block text-sm font-medium">
        Job posting URL
        <Input name="url" type="url" defaultValue={defaultValues?.url} className="mt-1" />
        <FieldError messages={errors.url} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Applied on
          <Input name="appliedOn" type="date" defaultValue={defaultValues?.appliedOn} className="mt-1" />
          <FieldError messages={errors.appliedOn} />
        </label>
        <label className="block text-sm font-medium">
          Status
          <Select name="status" defaultValue={defaultValues?.status ?? "APPLIED"} className="mt-1">
            {applicationStatusSchema.options.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0) + status.slice(1).toLowerCase()}
              </option>
            ))}
          </Select>
          <FieldError messages={errors.status} />
        </label>
      </div>

      <label className="block text-sm font-medium">
        Job description
        <Textarea name="jdText" rows={6} defaultValue={defaultValues?.jdText} className="mt-1" />
        <FieldError messages={errors.jdText} />
      </label>

      <label className="block text-sm font-medium">
        Notes
        <Textarea name="notes" rows={3} defaultValue={defaultValues?.notes} className="mt-1" />
        <FieldError messages={errors.notes} />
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
        <Link href="/applications" className="text-sm font-medium text-muted hover:underline">
          Cancel
        </Link>
      </div>
    </form>
  );
}
