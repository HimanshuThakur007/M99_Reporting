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
  reportName?: string;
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
  "/stock-sales/day-wise-stock-sale",
  "/stock/day-wise-stock-sale",
  "/stock-sales/day-wise-opening-stock-sale",
  "/stock/day-wise-opening-stock-sale",
  "/schemes/campaign-report",
  "/stock/scheme-report",
  "/masters/branch-master",
  "/stock/branch-master",
];

// Map between canonical domain paths and legacy /stock/* permission keys stored in DB roles
const ROUTE_PERMISSION_ALIASES: Record<string, string[]> = {
  "/stock-sales/day-wise-stock-sale": ["/stock/day-wise-stock-sale"],
  "/stock-sales/day-wise-opening-stock-sale": ["/stock/day-wise-opening-stock-sale"],
  "/stock-sales/import-local-sale-stock": ["/stock/import-local-sale-stock"],
  "/stock-sales/monthly-dcsi-ason": ["/stock/monthly-dcsi-ason"],
  "/sales/branch-day-date-sale": ["/stock/branch-day-date-sale"],
  "/sales/monthly-sale": ["/stock/monthly-sale"],
  "/sales/branch-monthly-sale": ["/stock/branch-monthly-sale"],
  "/sales/daily-import-local-sale-cont": ["/stock/daily-import-local-sale-cont"],
  "/sales/new-launch-item-performance": ["/stock/new-launch-item-performance"],
  "/sales/agg-sale-month": ["/reports/agg-sale-month", "/stock-sales/monthly-dcsi-ason", "/stock/monthly-dcsi-ason"],
  "/margin/item-comparison": ["/stock/margin-comparison"],
  "/purchase/po-tracking": ["/stock/po-tracking"],
  "/purchase/grn-summary": ["/stock/purchase-grn-summary"],
  "/purchase/last-grn": ["/stock/last-grn"],
  "/purchase/otb-format-local": ["/stock/otb-format-local"],
  "/purchase/otp-format-local": ["/purchase/otb-format-local", "/stock/otb-format-local", "/stock/otp-format-local"],
  "/suppliers/performance": ["/stock/supplier-performance", "/supplier-performance"],
  "/schemes/campaign-report": ["/stock/scheme-report"],
  "/masters/branch-master": ["/stock/branch-master"],
  "/masters/oracle-item-master": ["/stock/oracle-item-master"],
  "/operations/ingestion": ["/stock/ingestion"],
};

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

  // Handle route aliases (supports both new domain routes and legacy DB role permissions)
  const aliases = ROUTE_PERMISSION_ALIASES[path];
  if (aliases && aliases.some((alias) => permissions.includes(alias))) {
    return true;
  }
  for (const [canonical, legacyList] of Object.entries(ROUTE_PERMISSION_ALIASES)) {
    if (legacyList.includes(path) && permissions.includes(canonical)) {
      return true;
    }
  }

  // 2. Backward compatibility for legacy category-based permission keys
  if (path.startsWith("/admin")) {
    return permissions.includes("users:manage");
  }
  if (path.startsWith("/operations/ingestion") || path.startsWith("/stock/ingestion")) {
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
  if (
    path.startsWith("/stock") ||
    path.startsWith("/stock-sales") ||
    path.startsWith("/purchase") ||
    path.startsWith("/suppliers") ||
    path.startsWith("/schemes") ||
    path.startsWith("/masters") ||
    path.startsWith("/supplier-performance") ||
    path.startsWith("/reports")
  ) {
    if (permissions.includes("reports:inventory")) return true;
    if (permissions.includes("reports:store_stock")) {
      return STORE_STOCK_PATHS.some((allowed) => path.startsWith(allowed));
    }
    return false;
  }

  return false;
}
