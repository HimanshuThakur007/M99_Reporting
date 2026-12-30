export type UserRole = string;

export interface RoleDefinition {
  id: number;
  code: string;
  label: string;
  description: string | null;
  permissions: string[];
  badgeTone: string;
  isSystem: boolean;
  userCount?: number;
}

export interface PermissionCatalogItem {
  key: string;
  label: string;
  group: string;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  isActive: boolean;
  branchCode: number | null;
  department: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponseData {
  user: AuthUser;
  token?: string;
  expiresIn: string;
  permissions: string[];
}

export interface RoleBadgeStyle {
  badgeClass: string;
  dotClass: string;
}

const BADGE_TONE_STYLES: Record<string, RoleBadgeStyle> = {
  rose: {
    badgeClass:
      "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25",
    dotClass: "bg-rose-500",
  },
  teal: {
    badgeClass:
      "bg-[#0d6b8b]/12 text-[#0d6b8b] dark:text-sky-300 border-[#0d6b8b]/25",
    dotClass: "bg-[#0d6b8b]",
  },
  indigo: {
    badgeClass:
      "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
    dotClass: "bg-indigo-500",
  },
  emerald: {
    badgeClass:
      "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
    dotClass: "bg-emerald-500",
  },
  amber: {
    badgeClass:
      "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25",
    dotClass: "bg-amber-500",
  },
};

export function getRoleBadgeStyle(badgeTone?: string): RoleBadgeStyle {
  if (badgeTone && BADGE_TONE_STYLES[badgeTone]) {
    return BADGE_TONE_STYLES[badgeTone];
  }
  return BADGE_TONE_STYLES.teal;
}

const STORE_STOCK_PATHS = [
  "/stock/branch-closing-stock",
  "/stock/day-wise-stock-sale",
  "/stock/day-wise-opening-stock-sale",
  "/stock/scheme-report",
  "/stock/branch-master",
];

export function canPermissionsAccessPath(
  role: UserRole | undefined,
  permissions: string[],
  path: string,
): boolean {
  if (!role) return false;
  if (path === "/profile" || path.startsWith("/profile/")) return true;
  if (role === "ADMIN" || permissions.includes("*")) return true;

  // 1. Direct nav-item path permission (new granular RBAC)
  if (permissions.some((p) => p.startsWith("/") && (path === p || path.startsWith(`${p}/`)))) {
    return true;
  }

  // Handle route aliases
  if (path === "/supplier-performance" && permissions.includes("/stock/supplier-performance")) {
    return true;
  }
  if (path === "/stock/otp-format-local" && permissions.includes("/stock/otb-format-local")) {
    return true;
  }
  if (path === "/reports/agg-sale-month" && permissions.includes("/stock/monthly-dcsi-ason")) {
    return true;
  }

  // 2. Backward compatibility for legacy category-based permission keys
  if (path.startsWith("/admin")) {
    return permissions.includes("users:manage");
  }
  if (path.startsWith("/stock/ingestion")) {
    return permissions.includes("operations:ingestion");
  }
  if (path.startsWith("/data-sync")) {
    return permissions.includes("operations:sync");
  }
  if (path.startsWith("/api-docs")) {
    return permissions.includes("operations:api_catalog");
  }
  if (path.startsWith("/dashboard")) {
    return permissions.includes("dashboard:view");
  }
  if (path.startsWith("/settings")) {
    return permissions.includes("settings:view");
  }
  if (path.startsWith("/target-achievement")) {
    return permissions.includes("reports:targets");
  }
  if (path.startsWith("/margin")) {
    return permissions.includes("reports:margin");
  }
  if (path.startsWith("/sales")) {
    return permissions.includes("reports:sales");
  }
  if (path.startsWith("/price-range")) {
    return permissions.includes("reports:price_range");
  }
  if (path.startsWith("/stock") || path.startsWith("/supplier-performance") || path.startsWith("/reports")) {
    if (permissions.includes("reports:inventory")) return true;
    if (permissions.includes("reports:store_stock")) {
      return STORE_STOCK_PATHS.some((allowed) => path.startsWith(allowed));
    }
    return false;
  }

  return false;
}
