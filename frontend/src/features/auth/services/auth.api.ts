import { api } from "../../../services/api";
import type {
  AuthResponseData,
  AuthUser,
  PermissionCatalogItem,
  RoleDefinition,
  UserRole,
} from "../types/auth.types";

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export const authApi = {
  login: (payload: { email: string; password: string }) =>
    api.post<ApiEnvelope<AuthResponseData>>("/auth/login", payload),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    branchCode?: number | null;
    department?: string | null;
  }) => api.post<ApiEnvelope<AuthResponseData>>("/auth/register", payload),

  me: () =>
    api.get<
      ApiEnvelope<{
        user: AuthUser;
        permissions: string[];
      }>
    >("/auth/me"),

  logout: () => api.post<ApiEnvelope<null>>("/auth/logout"),

  getRoles: () => api.get<ApiEnvelope<RoleDefinition[]>>("/auth/roles"),

  changePassword: (payload: {
    currentPassword: string;
    newPassword: string;
  }) => api.post<ApiEnvelope<null>>("/auth/change-password", payload),
};

export const userManagementApi = {
  listUsers: (params?: { search?: string; role?: string }) => {
    const query: Record<string, string> = {};
    if (params?.search) query.search = params.search;
    if (params?.role && params.role !== "ALL") query.role = params.role;
    return api.get<ApiEnvelope<AuthUser[]>>("/users", query);
  },

  createUser: (payload: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    isActive?: boolean;
    branchCode?: number | null;
    department?: string | null;
  }) => api.post<ApiEnvelope<AuthUser>>("/users", payload),

  updateUser: (
    id: number,
    payload: Partial<{
      name: string;
      email: string;
      role: UserRole;
      isActive: boolean;
      branchCode: number | null;
      department: string | null;
      password: string;
    }>,
  ) => api.patch<ApiEnvelope<AuthUser>>(`/users/${id}`, payload),

  deleteUser: (id: number) =>
    api.delete<ApiEnvelope<null>>(`/users/${id}`),
};

export const roleMasterApi = {
  listRoles: () => api.get<ApiEnvelope<RoleDefinition[]>>("/roles"),

  listPermissions: () =>
    api.get<ApiEnvelope<PermissionCatalogItem[]>>("/roles/permissions"),

  createRole: (payload: {
    code: string;
    label: string;
    description?: string | null;
    permissions: string[];
    badgeTone?: string;
  }) => api.post<ApiEnvelope<RoleDefinition>>("/roles", payload),

  updateRole: (
    id: number,
    payload: Partial<{
      label: string;
      description: string | null;
      permissions: string[];
      badgeTone: string;
    }>,
  ) => api.patch<ApiEnvelope<RoleDefinition>>(`/roles/${id}`, payload),

  deleteRole: (id: number) =>
    api.delete<ApiEnvelope<null>>(`/roles/${id}`),
};
