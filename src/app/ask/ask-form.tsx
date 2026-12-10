"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { LogoMark } from "@/components/ui/logo-mark";
import { ASK_QUESTION_MAX_CHARS } from "@/lib/schemas";
import { askAction, type AskActionResult } from "./actions";

type Answer = Extract<AskActionResult, { ok: true }>;

const NETWORK_ERROR_MESSAGE = "Couldn't reach the server. Check your connection and try again.";

export function AskForm() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<Answer>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    setAnswer(undefined);
    startTransition(async () => {
      try {
        const result = await askAction(question);
        if (result.ok) setAnswer(result);
        else setError(result.message);
      } catch {
        setError(NETWORK_ERROR_MESSAGE);
      }
    });
  }

  return (
    <div>
      <form onSubmit={handleSubmit} className="rounded-card border border-line bg-surface p-5 shadow-xs">
        <label className="block text-sm font-medium">
          Your question
          <Textarea
            name="question"
            rows={3}
            maxLength={ASK_QUESTION_MAX_CHARS}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={pending}
            placeholder="e.g. What is the salary range for the Norvale role?"
            className="mt-1"
          />
        </label>
        <div className="mt-3 flex items-center gap-3">
          <Button type="submit" disabled={pending || question.trim() === ""}>
            {pending ? "Thinking…" : "Ask"}
          </Button>
          <p aria-live="polite" className="text-sm text-on-error-soft">
            {error}
          </p>
        </div>
      </form>

      <section aria-live="polite" aria-busy={pending} className="mt-8">
        {pending && <p className="text-sm text-muted">Searching your documents and writing an answer…</p>}
        {answer && (
          <div className="flex items-start gap-3">
            <LogoMark className="size-8" />
            <div className="min-w-0 flex-1 rounded-card rounded-tl-none border border-line bg-surface p-5 shadow-xs">
              <h2 className="mb-2 text-sm font-medium text-muted">Answer</h2>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{answer.answer}</p>
              {answer.citations.length > 0 && (
                <div className="mt-4 border-t border-line pt-4">
                  <h2 className="mb-2 text-sm font-medium text-muted">Sources</h2>
                  <ol className="flex flex-wrap gap-2 text-sm">
                    {answer.citations.map((c) => (
                      <li
                        key={c.n}
                        className="flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-on-accent-soft"
                      >
                        <span className="font-semibold tabular-nums">[{c.n}]</span>
                        <Link href={c.href} className="hover:underline">
                          {c.label}
                        </Link>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
