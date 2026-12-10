import type { ComponentProps } from "react";
import { formatStatus } from "@/lib/applications";
import type { ApplicationStatus } from "@/lib/schemas";

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "error";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-neutral-soft text-muted",
  accent: "bg-accent-soft text-on-accent-soft",
  success: "bg-success-soft text-on-success-soft",
  warning: "bg-warning-soft text-on-warning-soft",
  error: "bg-error-soft text-on-error-soft",
};

const STATUS_TONES: Record<ApplicationStatus, BadgeTone> = {
  WISHLIST: "neutral",
  APPLIED: "accent",
  INTERVIEW: "warning",
  OFFER: "success",
  REJECTED: "error",
};

export function Badge({
  tone = "neutral",
  className = "",
  ...props
}: ComponentProps<"span"> & { tone?: BadgeTone }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[tone]} ${className}`}
      {...props}
    />
  );
}

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return <Badge tone={STATUS_TONES[status]}>{formatStatus(status)}</Badge>;
}
