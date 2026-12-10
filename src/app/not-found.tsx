import Link from "next/link";

// Default export is required by Next.js for not-found pages.
export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <h1 className="mb-2 text-2xl font-semibold">Not found</h1>
      <p className="mb-6 text-sm text-zinc-500">
        That page or item doesn&apos;t exist. It may have been deleted.
      </p>
      <div className="flex gap-4 text-sm">
        <Link href="/applications" className="font-medium underline">
          Applications
        </Link>
        <Link href="/documents" className="font-medium underline">
          Documents
        </Link>
      </div>
    </main>
  );
}
