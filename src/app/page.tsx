import { redirect } from "next/navigation";

// This page only redirects, so there is no UI for Next.js to validate as "instant".
export const instant = false;

export default function Home() {
  redirect("/dashboard");
}
