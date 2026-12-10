"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/applications", label: "Applications" },
  { href: "/documents", label: "Documents" },
  { href: "/ask", label: "Ask" },
];

function LinkList({ pathname }: { pathname: string | null }) {
  return (
    <ul className="flex flex-wrap gap-0.5 sm:gap-1">
      {LINKS.map(({ href, label }) => {
        const active = pathname === href || pathname?.startsWith(`${href}/`);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={`block rounded-control px-2 py-1.5 font-medium sm:px-3 ${
                active
                  ? "bg-accent-soft text-on-accent-soft underline decoration-2 underline-offset-4"
                  : "text-muted hover:bg-neutral-soft hover:text-foreground"
              }`}
            >
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function NavLinks() {
  return <LinkList pathname={usePathname()} />;
}

/** Same links with none active, shown while the pathname is unknown during prerendering. */
export function NavLinksFallback() {
  return <LinkList pathname={null} />;
}
