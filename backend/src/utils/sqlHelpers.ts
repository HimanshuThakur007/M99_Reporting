import { Prisma } from "@prisma/client";

/**
 * Shared SQL & parameter-sanitization helpers for high-volume (5Cr+ row) report queries.
 */

// Guard against corrupted ERP cost/margin records (e.g. barcode-as-cost)
export const OUTLIER_GUARD_SQL =
  "ABS(a.cogs_value) < 100000000 AND ABS(a.margin_value_incl_coupon) < 100000000";

/** Escape single quotes for MSSQL string literals. */
export function escapeSql(str: string): string {
  return String(str).replace(/'/g, "''");
}

/** Validate and return a strict YYYY-MM-DD date string, or null if invalid. */
export function sanitizeDateStr(val?: string): string | null {
  if (!val) return null;
  const trimmed = String(val).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

/** Parse comma-separated strings or string arrays into clean non-empty trimmed values. */
export function parseArrayParam(param?: string | string[]): string[] {
  if (!param) return [];
  const raw = Array.isArray(param) ? param : String(param).split(",");
  return raw
    .map((p) => String(p).trim())
    .filter((p) => Boolean(p) && p !== "ALL");
}

/** Build a safe SQL `col IN (1, 2, ...)` clause for integer codes, or null if empty. */
export function buildIntInClause(column: string, param?: string | string[]): string | null {
  const codes = parseArrayParam(param)
    .map((b) => Number(b))
    .filter((n) => Number.isInteger(n) && n > 0);
  if (codes.length === 0) return null;
  return codes.length === 1
    ? `${column} = ${codes[0]}`
    : `${column} IN (${codes.join(",")})`;
}

/** Build a safe SQL `col IN ('a', 'b', ...)` clause for string values, or null if empty. */
export function buildStringInClause(column: string, param?: string | string[]): string | null {
  const list = parseArrayParam(param).map(escapeSql);
  if (list.length === 0) return null;
  return list.length === 1
    ? `${column} = '${list[0]}'`
    : `${column} IN (${list.map((v) => `'${v}'`).join(",")})`;
}

/** Build a parameterized Prisma.Sql `col IN (@P1, @P2, ...)` clause for integer codes. */
export function buildIntInSql(columnSql: string, param?: string | string[]): Prisma.Sql | null {
  const codes = parseArrayParam(param)
    .map((b) => Number(b))
    .filter((n) => Number.isInteger(n) && n > 0);
  if (codes.length === 0) return null;
  const col = Prisma.raw(columnSql);
  return codes.length === 1
    ? Prisma.sql`${col} = ${codes[0]}`
    : Prisma.sql`${col} IN (${Prisma.join(codes)})`;
}

/** Build a parameterized Prisma.Sql `col IN (@P1, @P2, ...)` clause for string values. */
export function buildStringInSql(columnSql: string, param?: string | string[]): Prisma.Sql | null {
  const list = parseArrayParam(param);
  if (list.length === 0) return null;
  const col = Prisma.raw(columnSql);
  return list.length === 1
    ? Prisma.sql`${col} = ${list[0]}`
    : Prisma.sql`${col} IN (${Prisma.join(list)})`;
}

/** Join non-empty Prisma.Sql clauses with ` AND `. */
export function joinSqlAnd(clauses: Prisma.Sql[]): Prisma.Sql {
  if (clauses.length === 0) return Prisma.sql`1=1`;
  return Prisma.join(clauses, " AND ");
}
