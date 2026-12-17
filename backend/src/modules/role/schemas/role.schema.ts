import { z } from "zod";

export const AVAILABLE_BADGE_TONES = ["teal", "rose", "indigo", "emerald", "amber"] as const;

export const createRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Role code must be at least 2 characters")
    .max(50)
    .transform((v) => v.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "")),
  label: z.string().trim().min(2, "Role name must be at least 2 characters").max(100),
  description: z.string().trim().max(500).optional().nullable(),
  permissions: z.array(z.string().trim().min(1)).min(1, "Select at least one permission"),
  badgeTone: z.enum(AVAILABLE_BADGE_TONES).optional().default("teal"),
});

export const updateRoleSchema = z.object({
  label: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  permissions: z.array(z.string().trim().min(1)).min(1).optional(),
  badgeTone: z.enum(AVAILABLE_BADGE_TONES).optional(),
});

export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
