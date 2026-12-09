import { z } from "zod";

export const visitSchema = z.object({
  path: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^\//, "Path must start with /"),
  referrer: z.string().trim().max(500).optional().nullable(),
});

export type VisitInput = z.infer<typeof visitSchema>;
