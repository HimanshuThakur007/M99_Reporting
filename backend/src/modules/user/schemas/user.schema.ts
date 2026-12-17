import { z } from "zod";

export const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.coerce.string().min(6, "Password must be at least 6 characters"),
  role: z.string().trim().min(1, "Role is required").toUpperCase(),
  isActive: z.boolean().optional().default(true),
  branchCode: z.coerce.number().int().positive().optional().nullable(),
  department: z.string().trim().max(120).optional().nullable(),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email("Valid email is required").toLowerCase().optional(),
  role: z.string().trim().min(1).toUpperCase().optional(),
  isActive: z.boolean().optional(),
  branchCode: z.coerce.number().int().positive().optional().nullable(),
  department: z.string().trim().max(120).optional().nullable(),
  password: z.coerce.string().min(6).optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
