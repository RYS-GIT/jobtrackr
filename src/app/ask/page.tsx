import { AskForm } from "./ask-form";

export default function AskPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="mb-2 text-2xl font-semibold">Ask</h1>
      <p className="mb-6 text-sm text-zinc-600 dark:text-zinc-400">
        Ask about your CV, job descriptions and notes. Answers come only from your own data, with numbered sources.
      </p>
      <AskForm />
    </main>
  );
}
