"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { deleteDocument } from "./actions";

type DeleteButtonProps = {
  id: string;
  label: string;
};

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="danger" disabled={pending} className="px-3! py-1!">
      {pending ? "Deleting…" : "Delete"}
    </Button>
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
