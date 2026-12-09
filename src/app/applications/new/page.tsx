import { createApplication } from "../actions";
import { ApplicationForm } from "../application-form";

export default function NewApplicationPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-semibold">New application</h1>
      <ApplicationForm action={createApplication} submitLabel="Create" />
    </main>
  );
}
