import type { ComponentProps } from "react";

const FIELD =
  "w-full rounded-control border border-control bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted disabled:opacity-50";

export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return <input className={`${FIELD} ${className}`} {...props} />;
}

export function Textarea({ className = "", ...props }: ComponentProps<"textarea">) {
  return <textarea className={`${FIELD} ${className}`} {...props} />;
}

// The native arrow ignores padding and hugs the border, so draw our own.
// Forced-colors mode drops background images, so it gets the native arrow back.
const SELECT =
  "appearance-none bg-(image:--select-chevron) bg-size-[1rem] bg-position-[right_0.75rem_center] bg-no-repeat pr-10 forced-colors:appearance-auto";

export function Select({ className = "", ...props }: ComponentProps<"select">) {
  return <select className={`${FIELD} ${SELECT} ${className}`} {...props} />;
}

export function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="mt-1 text-sm text-on-error-soft">{messages[0]}</p>;
}
