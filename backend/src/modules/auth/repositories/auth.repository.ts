import prisma from "../../../database/prisma";
import {
  RoleDefinition,
  SafeUser,
  parseRolePermissions,
} from "../types/auth.types";

export function sanitizeUser(user: any): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: String(user.role || "STORE_USER").toUpperCase(),
    isActive: Boolean(user.isActive),
    branchCode: user.branchCode ?? null,
    department: user.department ?? null,
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function mapRoleRecord(role: any): RoleDefinition {
  return {
    id: role.id,
    code: role.code,
    label: role.label,
    description: role.description ?? null,
    permissions: parseRolePermissions(role.permissions),
    badgeTone: role.badgeTone || "teal",
    isSystem: Boolean(role.isSystem),
  };
}

export const findUserByEmail = async (email: string) => {
  return prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });
};

export const findUserByLoginIdentifier = async (identifier: string) => {
  const normalized = identifier.trim().toLowerCase();

  // 1. Exact email match
  const exact = await prisma.user.findUnique({
    where: { email: normalized },
  });
  if (exact) return exact;

  // 2. Support shorthand usernames like "admin" or "admin@99" -> "admin@m99.com"
  const prefix = normalized.endsWith("@99")
    ? normalized.slice(0, -3)
    : !normalized.includes("@")
      ? normalized
      : null;

  if (prefix) {
    const m99Match = await prisma.user.findUnique({
      where: { email: `${prefix}@m99.com` },
    });
    if (m99Match) return m99Match;

    const prefixMatch = await prisma.user.findFirst({
      where: {
        email: { startsWith: `${prefix}@` },
      },
      orderBy: { id: "asc" },
    });
    if (prefixMatch) return prefixMatch;
  }

  return null;
};

export const findUserById = async (id: number) => {
  return prisma.user.findUnique({
    where: { id },
  });
};

export const createUser = async (data: {
  name: string;
  email: string;
  password: string;
  role?: string;
  branchCode?: number | null;
  department?: string | null;
  isActive?: boolean;
}) => {
  return prisma.user.create({
    data: {
      name: data.name,
      email: data.email.toLowerCase(),
      password: data.password,
      role: (data.role ?? "STORE_USER").toUpperCase(),
      branchCode: data.branchCode ?? null,
      department: data.department ?? null,
      isActive: data.isActive ?? true,
    },
  });
};

export const updateLastLogin = async (id: number) => {
  return prisma.user.update({
    where: { id },
    data: { lastLoginAt: new Date() },
  });
};

export const updatePassword = async (id: number, hashedPassword: string) => {
  return prisma.user.update({
    where: { id },
    data: { password: hashedPassword },
  });
};

export const listRoles = async (): Promise<RoleDefinition[]> => {
  const roles = await prisma.role.findMany({
    orderBy: [{ isSystem: "desc" }, { id: "asc" }],
  });
  return roles.map(mapRoleRecord);
};

export const findRoleByCode = async (code: string): Promise<RoleDefinition | null> => {
  const role = await prisma.role.findUnique({
    where: { code: code.trim().toUpperCase() },
  });
  return role ? mapRoleRecord(role) : null;
};
