import type { ComponentProps } from "react";

/** Padding is left to the caller, so tables and lists can sit flush with the edge. */
export function Card({ className = "", ...props }: ComponentProps<"div">) {
  return <div className={`rounded-card border border-line bg-surface shadow-xs ${className}`} {...props} />;
}
