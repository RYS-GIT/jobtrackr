import Link from "next/link";
import { Page, PageHeader } from "@/components/ui/page";

// Default export is required by Next.js for not-found pages.
export default function NotFound() {
  return (
    <Page>
      <PageHeader title="Not found" />
      <p className="mb-6 text-sm text-muted">
        That page or item doesn&apos;t exist. It may have been deleted.
      </p>
      <div className="flex gap-4 text-sm">
        <Link href="/applications" className="font-medium text-accent underline">
          Applications
        </Link>
        <Link href="/documents" className="font-medium text-accent underline">
          Documents
        </Link>
      </div>
    </Page>
  );
}
