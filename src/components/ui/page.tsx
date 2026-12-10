import type { ReactNode } from "react";

const WIDTHS = { wide: "max-w-5xl", narrow: "max-w-2xl" };

export function Page({ width = "wide", children }: { width?: keyof typeof WIDTHS; children: ReactNode }) {
  return <main className={`mx-auto w-full px-4 py-8 sm:py-10 ${WIDTHS[width]}`}>{children}</main>;
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions}
    </header>
  );
}
