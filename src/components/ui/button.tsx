import type { ComponentProps } from "react";

export type ButtonVariant = "primary" | "secondary" | "danger";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-control border px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-accent text-on-accent enabled:hover:opacity-90 [a&]:hover:opacity-90",
  secondary:
    "border-control bg-surface text-foreground enabled:hover:bg-neutral-soft [a&]:hover:bg-neutral-soft",
  // Outlined, so a column of delete buttons in a table stays calm.
  danger:
    "border-on-error-soft/60 bg-surface text-on-error-soft enabled:hover:bg-error-soft [a&]:hover:bg-error-soft",
};

/** For links that should look like buttons. */
export function buttonClasses(variant: ButtonVariant = "primary"): string {
  return `${BASE} ${VARIANTS[variant]}`;
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return <button className={`${buttonClasses(variant)} ${className}`} {...props} />;
}
