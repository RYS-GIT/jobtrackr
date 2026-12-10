/** Briefcase with a check. Keep the shapes in sync with src/app/icon.svg. */
export function LogoMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${className}`}>
      <rect width="24" height="24" rx="6" className="fill-accent" />
      <g
        fill="none"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-on-accent"
      >
        <path d="M9 8V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5V8" />
        <rect x="4.5" y="8" width="15" height="11" rx="2.5" />
        <path d="M9 13.5l2.2 2.2 4.3-4.3" />
      </g>
    </svg>
  );
}
