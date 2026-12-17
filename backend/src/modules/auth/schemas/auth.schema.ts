import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  email: z.string().trim().email("Please provide a valid email address").toLowerCase(),
  password: z.coerce.string().min(6, "Password must be at least 6 characters"),
  branchCode: z.coerce.number().int().positive().optional().nullable(),
  department: z.string().trim().max(120).optional().nullable(),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Username or email is required")
    .toLowerCase(),
  password: z.coerce.string().min(1, "Password is required"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.coerce.string().min(1, "Current password is required"),
  newPassword: z.coerce.string().min(6, "New password must be at least 6 characters"),
});

export const roleSchema = z.string().trim().min(1, "Role is required").toUpperCase();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
