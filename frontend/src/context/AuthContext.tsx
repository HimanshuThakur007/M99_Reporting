import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { authApi } from "../features/auth/services/auth.api";
import {
  canPermissionsAccessPath,
  getRoleBadgeStyle,
  type AuthUser,
  type RoleBadgeStyle,
  type RoleDefinition,
  type UserRole,
} from "../features/auth/types/auth.types";
import { AUTH_TOKEN_STORAGE_KEY } from "../services/api";

const AUTH_USER_STORAGE_KEY = "erp_auth_user";

export interface ResolvedRoleMeta {
  code: string;
  label: string;
  description: string | null;
  badgeClass: string;
  dotClass: string;
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  permissions: string[];
  roles: RoleDefinition[];
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (
    email: string,
    password: string,
  ) => Promise<{ user: AuthUser; permissions: string[] }>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  hasRole: (...roles: UserRole[]) => boolean;
  canAccessPath: (path: string) => boolean;
  getRoleMeta: (roleCode?: string) => ResolvedRoleMeta;
  refreshSession: () => Promise<void>;
  refreshRoles: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function readCachedUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(AUTH_TOKEN_STORAGE_KEY),
  );
  const [user, setUser] = useState<AuthUser | null>(() => readCachedUser());
  const [permissions, setPermissions] = useState<string[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    Boolean(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)),
  );

  const clearSession = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    localStorage.removeItem(AUTH_USER_STORAGE_KEY);
    localStorage.removeItem("m99_erp_mdi_tabs_v1");
    sessionStorage.removeItem("m99_erp_mdi_tabs_v1");
    setToken(null);
    setUser(null);
    setPermissions([]);
  }, []);

  const persistSession = useCallback(
    (nextToken: string, nextUser: AuthUser, nextPermissions: string[]) => {
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, nextToken);
      localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(nextUser));
      setToken(nextToken);
      setUser(nextUser);
      setPermissions(nextPermissions);
    },
    [],
  );

  const refreshRoles = useCallback(async () => {
    try {
      const res = await authApi.getRoles();
      if (res.success && Array.isArray(res.data)) {
        setRoles(res.data);
      }
    } catch {
      // Keep existing roles if fetch fails
    }
  }, []);

  const refreshSession = useCallback(async () => {
    const storedToken = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!storedToken) {
      clearSession();
      setIsLoading(false);
      return;
    }

    try {
      const res = await authApi.me();
      if (res.success && res.data?.user) {
        setToken(storedToken);
        setUser(res.data.user);
        setPermissions(res.data.permissions || []);
        localStorage.setItem(
          AUTH_USER_STORAGE_KEY,
          JSON.stringify(res.data.user),
        );
      } else {
        clearSession();
      }
    } catch {
      clearSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshRoles();
    refreshSession();
  }, [refreshRoles, refreshSession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("auth:unauthorized", handleUnauthorized);
    };
  }, [clearSession]);

  const login = async (
    email: string,
    password: string,
  ): Promise<{ user: AuthUser; permissions: string[] }> => {
    const res = await authApi.login({ email, password });
    if (!res.success || !res.data?.token || !res.data?.user) {
      throw new Error(res.message || "Invalid username/email or password");
    }
    const nextPermissions = res.data.permissions || [];
    persistSession(res.data.token, res.data.user, nextPermissions);
    await refreshRoles();
    return { user: res.data.user, permissions: nextPermissions };
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
  }): Promise<AuthUser> => {
    const res = await authApi.register(payload);
    if (!res.success || !res.data?.token || !res.data?.user) {
      throw new Error(res.message || "Registration failed");
    }
    persistSession(
      res.data.token,
      res.data.user,
      res.data.permissions || [],
    );
    return res.data.user;
  };

  const logout = async () => {
    try {
      if (token) {
        await authApi.logout();
      }
    } catch {
      // Ignore network errors on logout
    } finally {
      clearSession();
    }
  };

  const hasRole = useCallback(
    (...allowed: UserRole[]) => {
      if (!user) return false;
      return allowed.includes(user.role);
    },
    [user],
  );

  const canAccessPath = useCallback(
    (path: string) => canPermissionsAccessPath(user?.role, permissions, path),
    [user, permissions],
  );

  const getRoleMeta = useCallback(
    (roleCode?: string): ResolvedRoleMeta => {
      const normalized = (roleCode || "STORE_USER").toUpperCase();
      const found = roles.find((r) => r.code.toUpperCase() === normalized);
      const style: RoleBadgeStyle = getRoleBadgeStyle(found?.badgeTone);
      return {
        code: found?.code || normalized,
        label: found?.label || normalized.replace(/_/g, " "),
        description: found?.description ?? null,
        badgeClass: style.badgeClass,
        dotClass: style.dotClass,
      };
    },
    [roles],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        permissions,
        roles,
        isAuthenticated: Boolean(token && user),
        isLoading,
        login,
        register,
        logout,
        hasRole,
        canAccessPath,
        getRoleMeta,
        refreshSession,
        refreshRoles,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
};
