"use client";

import { useFormStatus } from "react-dom";
import { deleteDocument } from "./actions";

type DeleteButtonProps = {
  id: string;
  label: string;
};

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="text-sm text-red-600 hover:underline disabled:opacity-50"
    >
      {pending ? "Deleting…" : "Delete"}
    </button>
  );
}

export function DeleteDocumentButton({ id, label }: DeleteButtonProps) {
  return (
    <form
      action={deleteDocument.bind(null, id)}
      onSubmit={(event) => {
        if (!window.confirm(`Delete ${label}? This can't be undone.`)) {
          event.preventDefault();
        }
      }}
    >
      <SubmitButton />
    </form>
  );
}
