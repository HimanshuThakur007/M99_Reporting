import prisma from "../../../database/prisma";
import { sanitizeUser } from "../../auth/repositories/auth.repository";
import { UserRole } from "../../auth/types/auth.types";

function mapAdminUser(user: any) {
  return {
    ...sanitizeUser(user),
    password: user.password,
  };
}

export const listUsers = async (filters?: {
  search?: string;
  role?: string;
}) => {
  const where: any = {};

  if (filters?.role && filters.role !== "ALL") {
    where.role = filters.role;
  }

  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { name: { contains: q } },
      { email: { contains: q } },
      { department: { contains: q } },
    ];
  }

  const users = await prisma.user.findMany({
    where,
    orderBy: [{ role: "asc" }, { createdAt: "desc" }],
  });

  return users.map(mapAdminUser);
};

export const findById = async (id: number) => {
  return prisma.user.findUnique({ where: { id } });
};

export const findByEmail = async (email: string) => {
  return prisma.user.findUnique({ where: { email: email.toLowerCase() } });
};

export const createUser = async (data: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  isActive: boolean;
  branchCode?: number | null;
  department?: string | null;
}) => {
  const created = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email.toLowerCase(),
      password: data.password,
      role: data.role,
      isActive: data.isActive,
      branchCode: data.branchCode ?? null,
      department: data.department ?? null,
    },
  });
  return mapAdminUser(created);
};

export const updateUser = async (
  id: number,
  data: Partial<{
    name: string;
    email: string;
    role: UserRole;
    isActive: boolean;
    branchCode: number | null;
    department: string | null;
    password: string;
  }>,
) => {
  const updated = await prisma.user.update({
    where: { id },
    data,
  });
  return mapAdminUser(updated);
};

export const deleteUser = async (id: number) => {
  await prisma.user.delete({ where: { id } });
};
