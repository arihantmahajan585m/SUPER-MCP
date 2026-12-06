import { z } from "zod";
import { PROBLEM_CATEGORIES } from "../domain/incident";
import { safePublicUrlSchema } from "./ssrf";

export const discoverIncidentSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters").max(140),
  category: z.enum(PROBLEM_CATEGORIES),
  locationText: z.string().min(3, "Location is required").max(200),
  description: z.string().min(15, "Provide at least 15 characters of detail").max(2000),
  referenceUrl: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v === "" ? undefined : v))
    .pipe(safePublicUrlSchema.optional()),
});
