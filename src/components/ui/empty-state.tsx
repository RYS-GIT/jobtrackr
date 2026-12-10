import type { ReactNode } from "react";

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-control p-8 text-center text-sm text-muted">
      {children}
    </div>
  );
}
