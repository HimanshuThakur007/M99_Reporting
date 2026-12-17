export type UserRole = string;

export interface RoleDefinition {
  id: number;
  code: string;
  label: string;
  description: string | null;
  permissions: string[];
  badgeTone: string;
  isSystem: boolean;
}

export interface SafeUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  branchCode: number | null;
  department: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface JwtUserPayload {
  id: number;
  email: string;
  role: UserRole;
  branchCode: number | null;
}

export function parseRolePermissions(rawPermissions: string | null | undefined): string[] {
  if (!rawPermissions) return [];
  try {
    const parsed = JSON.parse(rawPermissions);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
