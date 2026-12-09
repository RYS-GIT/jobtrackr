import Link from "next/link";

export function Nav() {
  return (
    <nav className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex w-full max-w-4xl items-center gap-6 px-4 py-3 text-sm">
        <Link href="/dashboard" className="font-semibold">
          JobTrackr
        </Link>
        <Link href="/dashboard" className="hover:underline">
          Dashboard
        </Link>
        <Link href="/applications" className="hover:underline">
          Applications
        </Link>
        <Link href="/documents" className="hover:underline">
          Documents
        </Link>
        <Link href="/ask" className="hover:underline">
          Ask
        </Link>
      </div>
    </nav>
  );
}
