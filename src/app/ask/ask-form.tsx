"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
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
      <form onSubmit={handleSubmit}>
        <label className="block text-sm font-medium">
          Your question
          <textarea
            name="question"
            rows={3}
            maxLength={ASK_QUESTION_MAX_CHARS}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={pending}
            placeholder="e.g. What is the salary range for the Norvale role?"
            className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none disabled:opacity-50 dark:border-zinc-700"
          />
        </label>
        <div className="mt-2 flex items-center gap-3">
          <button
            type="submit"
            disabled={pending || question.trim() === ""}
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium disabled:opacity-50 dark:border-zinc-700"
          >
            {pending ? "Thinking…" : "Ask"}
          </button>
          <p aria-live="polite" className="text-sm text-red-600">
            {error}
          </p>
        </div>
      </form>

      <section aria-live="polite" aria-busy={pending} className="mt-8">
        {pending && <p className="text-sm text-zinc-500">Searching your documents and writing an answer…</p>}
        {answer && (
          <>
            <h2 className="mb-2 text-sm font-medium text-zinc-500">Answer</h2>
            <p className="whitespace-pre-wrap rounded-md border border-zinc-200 p-4 text-sm dark:border-zinc-800">
              {answer.answer}
            </p>
            {answer.citations.length > 0 && (
              <>
                <h2 className="mt-6 mb-2 text-sm font-medium text-zinc-500">Sources</h2>
                <ol className="space-y-1 text-sm">
                  {answer.citations.map((c) => (
                    <li key={c.n}>
                      <span className="mr-2 text-zinc-500">[{c.n}]</span>
                      <Link href={c.href} className="hover:underline">
                        {c.label}
                      </Link>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}
