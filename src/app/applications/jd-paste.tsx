"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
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
    <section className="mb-6 rounded-card border border-line bg-surface p-5 shadow-xs">
      <label className="block text-sm font-medium">
        Paste job description
        <Textarea
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={pending}
          className="mt-1"
        />
      </label>
      <div className="mt-3 flex items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          onClick={handleParse}
          disabled={pending || text.trim() === ""}
        >
          {pending ? "Parsing…" : "Parse and pre-fill"}
        </Button>
        <p aria-live="polite" className="text-sm text-on-error-soft">
          {error}
        </p>
      </div>
    </section>
  );
}
