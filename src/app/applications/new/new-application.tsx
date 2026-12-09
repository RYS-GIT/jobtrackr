"use client";

import { useRef, useState } from "react";
import { mergePrefill } from "@/lib/jd-prefill";
import { applicationStatusSchema, type JdParsed } from "@/lib/schemas";
import { createApplication } from "../actions";
import { AI_SUGGESTED_LABEL, ApplicationForm, type ApplicationFormValues } from "../application-form";
import { JdPaste } from "../jd-paste";

type Parsed = {
  data: JdParsed;
  defaults: Partial<ApplicationFormValues>;
  aiSuggested: Array<keyof ApplicationFormValues>;
  version: number;
};

function SkillList({ label, skills }: { label: string; skills: string[] }) {
  return (
    <div>
      <dt className="font-medium">{label}</dt>
      <dd className="text-zinc-600 dark:text-zinc-400">{skills.length ? skills.join(", ") : "—"}</dd>
    </div>
  );
}

function ParsedSummary({ data }: { data: JdParsed }) {
  return (
    <dl className="mb-6 grid gap-3 rounded-md bg-zinc-50 p-4 text-sm sm:grid-cols-2 dark:bg-zinc-900">
      <p className="text-xs text-amber-700 sm:col-span-2 dark:text-amber-400">{AI_SUGGESTED_LABEL}</p>
      <div>
        <dt className="font-medium">Location</dt>
        <dd className="text-zinc-600 dark:text-zinc-400">{data.location ?? "—"}</dd>
      </div>
      <div>
        <dt className="font-medium">Seniority</dt>
        <dd className="text-zinc-600 dark:text-zinc-400">{data.seniority ?? "—"}</dd>
      </div>
      <SkillList label="Required skills" skills={data.requiredSkills} />
      <SkillList label="Nice to have" skills={data.niceToHaveSkills} />
    </dl>
  );
}

// Read what the user has typed so a remount after parsing does not wipe it.
function readFormValues(container: HTMLElement | null): Partial<ApplicationFormValues> {
  const form = container?.querySelector("form");
  if (!form) return {};
  const data = new FormData(form);
  const text = (name: keyof ApplicationFormValues) => {
    const value = data.get(name);
    return typeof value === "string" ? value : "";
  };
  const status = applicationStatusSchema.safeParse(data.get("status"));
  return {
    company: text("company"),
    role: text("role"),
    url: text("url"),
    appliedOn: text("appliedOn"),
    jdText: text("jdText"),
    notes: text("notes"),
    ...(status.success ? { status: status.data } : {}),
  };
}

export function NewApplication() {
  const [parsed, setParsed] = useState<Parsed>();
  const formContainer = useRef<HTMLDivElement>(null);

  function handleParsed(data: JdParsed, jdText: string) {
    const current = readFormValues(formContainer.current);
    const merged = mergePrefill(
      { company: current.company ?? "", role: current.role ?? "" },
      data,
      parsed?.data,
    );
    const defaults: Partial<ApplicationFormValues> = {
      ...current,
      company: merged.company,
      role: merged.role,
      jdText,
    };
    setParsed((prev) => ({
      data,
      defaults,
      aiSuggested: merged.aiSuggested,
      version: (prev?.version ?? 0) + 1,
    }));
  }

  return (
    <>
      <JdPaste onParsed={handleParsed} />
      {parsed && <ParsedSummary data={parsed.data} />}
      <div ref={formContainer}>
        {/* Uncontrolled inputs ignore new defaultValues: remount the form after each parse. */}
        <ApplicationForm
          key={parsed?.version ?? 0}
          action={createApplication}
          submitLabel="Create"
          defaultValues={parsed?.defaults}
          aiSuggested={parsed?.aiSuggested}
          // Stored as the raw parse of the pasted JD, even if the user edits fields afterwards.
          hiddenFields={parsed && { jdParsed: JSON.stringify(parsed.data) }}
        />
      </div>
    </>
  );
}
