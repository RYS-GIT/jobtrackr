"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Page, PageHeader } from "@/components/ui/page";

type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

// Default export is required by Next.js for error boundaries.
// Shows a fixed message: error.message may hold internals for client-side errors.
export default function ErrorPage({ error, reset }: ErrorPageProps) {
  return (
    <Page>
      <PageHeader title="Something went wrong" />
      <p className="mb-6 text-sm text-muted">
        The page couldn&apos;t load or the last action failed. Check that the database is running, then try
        again.
        {error.digest && <span className="block pt-1 font-mono text-xs">Reference: {error.digest}</span>}
      </p>
      <div className="flex items-center gap-4 text-sm">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Link href="/dashboard" className="font-medium text-accent hover:underline">
          Back to dashboard
        </Link>
      </div>
    </Page>
  );
}
