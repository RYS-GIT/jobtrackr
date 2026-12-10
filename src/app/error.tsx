"use client";

import Link from "next/link";

type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

// Default export is required by Next.js for error boundaries.
// Shows a fixed message: error.message may hold internals for client-side errors.
export default function ErrorPage({ error, reset }: ErrorPageProps) {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <h1 className="mb-2 text-2xl font-semibold">Something went wrong</h1>
      <p className="mb-6 text-sm text-zinc-500">
        The page couldn&apos;t load or the last action failed. Check that the database is running, then try
        again.
        {error.digest && <span className="block pt-1 font-mono text-xs">Reference: {error.digest}</span>}
      </p>
      <div className="flex gap-4 text-sm">
        <button
          type="button"
          onClick={reset}
          className="rounded-md bg-foreground px-4 py-2 font-medium text-background"
        >
          Try again
        </button>
        <Link href="/dashboard" className="py-2 hover:underline">
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}
