import prisma from "../../../database/prisma";

const COLUMN_ACCESS_KEY = "oracle_item_master_role_columns";

export interface OracleItemMasterColumnAccessConfig {
  defaultNonAdminColumns: string[] | null;
  roleColumns: Record<string, string[] | null>;
}

const DEFAULT_CONFIG: OracleItemMasterColumnAccessConfig = {
  defaultNonAdminColumns: null,
  roleColumns: {},
};

export async function getOracleItemMasterColumnAccessConfig(): Promise<OracleItemMasterColumnAccessConfig> {
  try {
    const row = await prisma.columnVisibility.findUnique({
      where: { key: COLUMN_ACCESS_KEY },
    });
    if (!row?.hiddenColumns) {
      return { ...DEFAULT_CONFIG, roleColumns: {} };
    }
    const parsed = JSON.parse(row.hiddenColumns);
    return {
      defaultNonAdminColumns: Array.isArray(parsed?.defaultNonAdminColumns)
        ? parsed.defaultNonAdminColumns.map(String)
        : null,
      roleColumns:
        parsed?.roleColumns && typeof parsed.roleColumns === "object"
          ? parsed.roleColumns
          : {},
    };
  } catch {
    return { ...DEFAULT_CONFIG, roleColumns: {} };
  }
}

export async function saveOracleItemMasterRoleColumns(
  role: string,
  allowedColumns: string[] | null
): Promise<OracleItemMasterColumnAccessConfig> {
  const normalizedRole = String(role || "").trim().toUpperCase();
  const current = await getOracleItemMasterColumnAccessConfig();

  const sanitizedCols =
    allowedColumns === null
      ? null
      : Array.from(new Set(allowedColumns.map((c) => String(c).trim()).filter(Boolean)));

  const next: OracleItemMasterColumnAccessConfig = {
    defaultNonAdminColumns: current.defaultNonAdminColumns,
    roleColumns: { ...current.roleColumns },
  };

  if (normalizedRole === "DEFAULT_NON_ADMIN" || normalizedRole === "ALL_NON_ADMIN") {
    next.defaultNonAdminColumns = sanitizedCols;
  } else if (normalizedRole && normalizedRole !== "ADMIN") {
    if (sanitizedCols === null) {
      delete next.roleColumns[normalizedRole];
    } else {
      next.roleColumns[normalizedRole] = sanitizedCols;
    }
  }

  const serialized = JSON.stringify(next);
  await prisma.columnVisibility.upsert({
    where: { key: COLUMN_ACCESS_KEY },
    update: { hiddenColumns: serialized },
    create: { key: COLUMN_ACCESS_KEY, hiddenColumns: serialized },
  });

  return next;
}

export async function resolveAllowedColumnsForRole(
  role?: string | null
): Promise<string[] | null> {
  const normalizedRole = String(role || "").trim().toUpperCase();
  if (!normalizedRole || normalizedRole === "ADMIN") {
    return null; // Unrestricted (all columns)
  }

  const config = await getOracleItemMasterColumnAccessConfig();
  if (Object.prototype.hasOwnProperty.call(config.roleColumns, normalizedRole)) {
    return config.roleColumns[normalizedRole] ?? null;
  }
  return config.defaultNonAdminColumns ?? null;
}
