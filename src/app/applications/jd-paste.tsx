"use client";

import { useState, useTransition } from "react";
import type { JdParsed } from "@/lib/schemas";
import { parseJobDescriptionAction } from "./actions";

type JdPasteProps = {
  onParsed: (data: JdParsed, jdText: string) => void;
};

const NETWORK_ERROR_MESSAGE = "Couldn't reach the server. Check your connection and try again.";

export function JdPaste({ onParsed }: JdPasteProps) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function handleParse() {
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await parseJobDescriptionAction(text);
        if (result.ok) onParsed(result.data, text);
        else setError(result.message);
      } catch {
        setError(NETWORK_ERROR_MESSAGE);
      }
    });
  }

  return (
    <section className="mb-8 rounded-md border border-zinc-200 p-4 dark:border-zinc-800">
      <label className="block text-sm font-medium">
        Paste job description
        <textarea
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={pending}
          className="mt-1 w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none disabled:opacity-50 dark:border-zinc-700"
        />
      </label>
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={handleParse}
          disabled={pending || text.trim() === ""}
          className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium disabled:opacity-50 dark:border-zinc-700"
        >
          {pending ? "Parsing…" : "Parse and pre-fill"}
        </button>
        <p aria-live="polite" className="text-sm text-red-600">
          {error}
        </p>
      </div>
    </section>
  );
}
