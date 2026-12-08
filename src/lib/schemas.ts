import { z } from "zod";

export const applicationStatusSchema = z.enum([
  "WISHLIST",
  "APPLIED",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
]);

export const applicationInputSchema = z.object({
  company: z.string().trim().min(1, "Company is required"),
  role: z.string().trim().min(1, "Role is required"),
  status: applicationStatusSchema.default("APPLIED"),
  notes: z.string().trim().optional(),
});

export type ApplicationInput = z.infer<typeof applicationInputSchema>;
