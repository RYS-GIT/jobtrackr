import Link from "next/link";
import { Suspense } from "react";
import { LogoMark } from "@/components/ui/logo-mark";
import { NavLinks, NavLinksFallback } from "./nav-links";

export function Nav() {
  return (
    <nav className="border-b border-line bg-surface">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 text-sm">
        <Link href="/dashboard" className="flex items-center gap-2 text-base font-semibold tracking-tight">
          <LogoMark />
          JobTrackr
        </Link>
        <Suspense fallback={<NavLinksFallback />}>
          <NavLinks />
        </Suspense>
      </div>
    </nav>
  );
}
