import { logicDb } from "../../../database/external";
import {
  buildSqlInsertBatches,
  toFiniteNumber,
  escapeSqlLiteral,
} from "../../../utils/syncDbHelpers";

export interface RawClosingStockRow {
  Report_End_Date: Date | string;
  CS_Qty: number;
  CS_Val_BCP: number;
  CS_Val_SP: number;
  User_Code: string;
  Item_Det_Code: number;
  Item_SP: number;
  Item_BCP: number;
  Godown_Code: number;
  Godown_Name: string;
  Branch_Code: number;
}

export const NON_RETRYABLE_SQL_NUMBERS = new Set([
  102, 156, 207, 208, 245, 515, 547, 2627, 8114, 8152,
]);

/**
 * Format a Date object to YYYY-MM-DD
 */
export function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Build list of (monthYear, reportEndDate) from 2024-04 (or startMonthYear) up to yesterday's month.
 * Past months use their month-end date; the current month uses yesterday (DATEADD(DAY, -1, GETDATE())).
 */
export function getMonthlyClosingDatesFromAprilToNow(
  startMonthYear?: string,
  endMonthYear?: string,
  referenceDate: Date = new Date()
): Array<{ monthYear: string; reportEndDate: string; nextDay: string; isCurrentMonth: boolean }> {
  const yesterday = new Date(referenceDate);
  yesterday.setDate(yesterday.getDate() - 1);
  const endY = yesterday.getFullYear();
  const endM = yesterday.getMonth() + 1;

  // Default start: 01-04-2024 (FY 2024-25 onwards)
  let startY = 2024;
  let startM = 4;

  if (startMonthYear && /^\d{4}-\d{2}$/.test(startMonthYear)) {
    const [y, m] = startMonthYear.split("-").map(Number);
    startY = y;
    startM = m;
  }

  let limitY = endY;
  let limitM = endM;
  if (endMonthYear && /^\d{4}-\d{2}$/.test(endMonthYear)) {
    const [y, m] = endMonthYear.split("-").map(Number);
    limitY = y;
    limitM = m;
  }

  const months: Array<{
    monthYear: string;
    reportEndDate: string;
    nextDay: string;
    isCurrentMonth: boolean;
  }> = [];
  let y = startY;
  let m = startM;

  while (y < limitY || (y === limitY && m <= limitM)) {
    const monthYear = `${y}-${String(m).padStart(2, "0")}`;
    const isCurrentMonth = y === endY && m === endM;

    const endDateObj = isCurrentMonth
      ? new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate())
      : new Date(y, m, 0); // last day of month m

    const nextDayObj = new Date(
      endDateObj.getFullYear(),
      endDateObj.getMonth(),
      endDateObj.getDate() + 1
    );

    months.push({
      monthYear,
      reportEndDate: formatDate(endDateObj),
      nextDay: formatDate(nextDayObj),
      isCurrentMonth,
    });

    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }

  return months;
}

/**
 * Build the Closing Stock query dynamically for a single branch or group of branches.
 */
export function buildClosingStockQuery(
  options: {
    reportEndDate: string;
    nextDay: string;
    branchCodes?: number[];
    branchFrom?: number;
    branchTo?: number;
    items?: number[];
    godowns?: number[];
    includeWarehouses?: boolean;
    limit?: number;
  },
  fySuffix: string = "20262027"
): string {
  const {
    reportEndDate,
    nextDay,
    branchCodes,
    branchFrom,
    branchTo,
    items,
    godowns,
    includeWarehouses,
    limit,
  } = options;

  if (!/^\d{8}$/.test(fySuffix)) {
    throw new Error(`Invalid Logic ERP financial year suffix: ${fySuffix}`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reportEndDate) || !/^\d{4}-\d{2}-\d{2}$/.test(nextDay)) {
    throw new Error(`Invalid date format for closing stock query: ${reportEndDate}, ${nextDay}`);
  }

  // Branch condition
  const defaultMinBranch = includeWarehouses ? 5000 : 5003;
  let branchFilterSql = `SD.Branch_Code >= ${defaultMinBranch}`;
  if (branchCodes && branchCodes.length > 0) {
    const safeCodes = branchCodes.map((c) => Math.trunc(Number(c)));
    branchFilterSql =
      safeCodes.length === 1
        ? `SD.Branch_Code = ${safeCodes[0]}`
        : `SD.Branch_Code IN (${safeCodes.join(",")})`;
  } else if (branchFrom != null && branchTo != null) {
    branchFilterSql = `SD.Branch_Code BETWEEN ${Math.trunc(Number(branchFrom))} AND ${Math.trunc(Number(branchTo))}`;
  } else if (branchFrom != null) {
    branchFilterSql = `SD.Branch_Code >= ${Math.trunc(Number(branchFrom))}`;
  }

  // Godown condition: If specific godowns are requested, filter by them; otherwise extract ALL godowns!
  const godownFilterSql =
    godowns && godowns.length > 0
      ? `SD.Godown_Code IN (${godowns.map((g) => Math.trunc(Number(g))).join(",")})`
      : "SD.Godown_Code IS NOT NULL";

  const topClause = limit ? `TOP ${Math.trunc(Number(limit))}` : "";
  const hasItems = items && items.length > 0;

  if (hasItems) {
    // When specific items are requested: filter Lots first
    const itemValues = items.map((i) => `(${Math.trunc(Number(i))})`).join(",");
    return `
-- ============================================================
-- Closing Stock (Filtered Items) as on @ReportEndDate
-- ============================================================
DECLARE @ReportEndDate date = '${reportEndDate}';
DECLARE @NextDay       date = '${nextDay}';

DECLARE @Items TABLE (Code int PRIMARY KEY);
INSERT INTO @Items VALUES ${itemValues};

WITH Lots AS (
    SELECT  LM.Lot_Code, LM.Item_Det_Code, LM.Sp_Rate1, LM.Mrp
    FROM Lot_Mst AS LM WITH (NOLOCK)
    WHERE LM.Exp_dmg IN ('N', 'E', 'D')
      AND LM.Item_Det_Code IN (SELECT Code FROM @Items)
),
Stk AS (
    SELECT  SD.Lot_Code, SD.Branch_Code, SD.Godown_Code,
            SUM(SD.Net_Qty) AS CS_Qty
    FROM STK_Dtxn${fySuffix} AS SD WITH (NOLOCK)
    JOIN Lots AS L ON L.Lot_Code = SD.Lot_Code
    WHERE SD.Date_ < @NextDay
      AND ${branchFilterSql}
      AND ${godownFilterSql}
    GROUP BY SD.Lot_Code, SD.Branch_Code, SD.Godown_Code
    HAVING SUM(SD.Net_Qty) <> 0
)
SELECT ${topClause}
    @ReportEndDate                     AS Report_End_Date,
    SUM(S.CS_Qty)                      AS CS_Qty,
    SUM(S.CS_Qty * L.Sp_Rate1)         AS CS_Val_BCP,
    SUM(S.CS_Qty * L.Mrp)              AS CS_Val_SP,
    MAX(IMD.User_Code)                 AS User_Code,
    L.Item_Det_Code                    AS Item_Det_Code,
    MAX(IMD.Mrp)                       AS Item_SP,
    MAX(IMD.Basic_Rate)                AS Item_BCP,
    S.Godown_Code                      AS Godown_Code,
    MAX(GDM.Godown_Name)               AS Godown_Name,
    S.Branch_Code                      AS Branch_Code
FROM Stk AS S
JOIN Lots           AS L    ON L.Lot_Code        = S.Lot_Code
JOIN Branch_Mst     AS BM   WITH (NOLOCK) ON BM.Branch_Code    = S.Branch_Code
JOIN Godown_Mst     AS GDM  WITH (NOLOCK) ON GDM.Godown_Code   = S.Godown_Code
JOIN It_Mst_Det     AS IMD  WITH (NOLOCK) ON IMD.Item_Det_Code = L.Item_Det_Code
GROUP BY
    S.Branch_Code,
    L.Item_Det_Code,
    S.Godown_Code
HAVING SUM(S.CS_Qty) <> 0
ORDER BY S.Branch_Code, L.Item_Det_Code
OPTION (RECOMPILE);
    `.trim();
  }

  // When ALL items are requested: group STK_Dtxn by branch & lot using non-clustered Branch_Code seek
  return `
-- ============================================================
-- Closing Stock (ALL Items) as on @ReportEndDate
-- ============================================================
DECLARE @ReportEndDate date = '${reportEndDate}';
DECLARE @NextDay       date = '${nextDay}';

WITH Stk AS (
    SELECT  SD.Lot_Code, SD.Branch_Code, SD.Godown_Code,
            SUM(SD.Net_Qty) AS CS_Qty
    FROM STK_Dtxn${fySuffix} AS SD WITH (NOLOCK)
    WHERE SD.Date_ < @NextDay
      AND ${branchFilterSql}
      AND ${godownFilterSql}
    GROUP BY SD.Lot_Code, SD.Branch_Code, SD.Godown_Code
    HAVING SUM(SD.Net_Qty) <> 0
)
SELECT ${topClause}
    @ReportEndDate                     AS Report_End_Date,
    SUM(S.CS_Qty)                      AS CS_Qty,
    SUM(S.CS_Qty * LM.Sp_Rate1)        AS CS_Val_BCP,
    SUM(S.CS_Qty * LM.Mrp)             AS CS_Val_SP,
    MAX(IMD.User_Code)                 AS User_Code,
    LM.Item_Det_Code                   AS Item_Det_Code,
    MAX(IMD.Mrp)                       AS Item_SP,
    MAX(IMD.Basic_Rate)                AS Item_BCP,
    S.Godown_Code                      AS Godown_Code,
    MAX(GDM.Godown_Name)               AS Godown_Name,
    S.Branch_Code                      AS Branch_Code
FROM Stk AS S
JOIN Lot_Mst        AS LM   WITH (NOLOCK) ON LM.Lot_Code        = S.Lot_Code AND LM.Exp_dmg IN ('N', 'E', 'D')
JOIN Branch_Mst     AS BM   WITH (NOLOCK) ON BM.Branch_Code    = S.Branch_Code
JOIN Godown_Mst     AS GDM  WITH (NOLOCK) ON GDM.Godown_Code   = S.Godown_Code
JOIN It_Mst_Det     AS IMD  WITH (NOLOCK) ON IMD.Item_Det_Code = LM.Item_Det_Code
GROUP BY
    S.Branch_Code,
    LM.Item_Det_Code,
    S.Godown_Code
HAVING SUM(S.CS_Qty) <> 0
ORDER BY S.Branch_Code, LM.Item_Det_Code
OPTION (RECOMPILE);
  `.trim();
}

/**
 * Shared SQL insert-batch builder for both `closing_stock` and `monthly_closing_stock`.
 */
export function buildClosingStockInsertBatches(params: {
  table: "closing_stock" | "monthly_closing_stock";
  rows: RawClosingStockRow[];
  fallbackBranchCode: number;
  defaultReportDate: string;
  monthYear?: string;
}): string[] {
  const { table, rows, fallbackBranchCode, defaultReportDate, monthYear } = params;
  const baseColumns = [
    "report_date",
    "branch_code",
    "item_det_code",
    "user_code",
    "godown_code",
    "godown_name",
    "item_sp",
    "item_bcp",
    "cs_qty",
    "cs_val_bcp",
    "cs_val_sp",
    "created_at",
    "updated_at",
  ];
  const columns = table === "monthly_closing_stock" ? ["month_year", ...baseColumns] : baseColumns;

  return buildSqlInsertBatches({
    table,
    columns,
    rows,
    formatRow: (r) => {
      let dateStr = defaultReportDate;
      if (table === "closing_stock") {
        if (r.Report_End_Date instanceof Date) {
          dateStr = formatDate(r.Report_End_Date);
        } else if (typeof r.Report_End_Date === "string") {
          dateStr = r.Report_End_Date.split("T")[0];
        }
      }

      const branchCode = toFiniteNumber(r.Branch_Code, fallbackBranchCode);
      const itemDetCode = toFiniteNumber(r.Item_Det_Code);
      const userCodeEsc = escapeSqlLiteral(r.User_Code);
      const godownCode = toFiniteNumber(r.Godown_Code);
      const godownNameEsc = escapeSqlLiteral(r.Godown_Name);
      const itemSpNum = r.Item_SP != null ? Number(r.Item_SP) : NaN;
      const itemSp = Number.isFinite(itemSpNum) ? itemSpNum : "NULL";
      const itemBcpNum = r.Item_BCP != null ? Number(r.Item_BCP) : NaN;
      const itemBcp = Number.isFinite(itemBcpNum) ? itemBcpNum : "NULL";
      const csQty = toFiniteNumber(r.CS_Qty);
      const csValBcp = toFiniteNumber(r.CS_Val_BCP);
      const csValSp = toFiniteNumber(r.CS_Val_SP);

      const commonValues = `'${dateStr}', ${branchCode}, ${itemDetCode}, '${userCodeEsc}', ${godownCode}, '${godownNameEsc}', ${itemSp}, ${itemBcp}, ${csQty}, ${csValBcp}, ${csValSp}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP`;
      if (table === "monthly_closing_stock") {
        return `('${escapeSqlLiteral(monthYear || "")}', ${commonValues})`;
      }
      return `(${commonValues})`;
    },
  });
}

/**
 * Fetch the target branch list from Logic ERP using parameterized queries.
 */
export async function fetchTargetBranches(options: {
  branches?: number[];
  branchFrom?: number;
  branchTo?: number;
  includeWarehouses?: boolean;
}): Promise<Array<{ code: number; name: string }>> {
  if (options.branches && options.branches.length > 0) {
    return options.branches.map((b) => ({ code: b, name: `Branch ${b}` }));
  }

  if (options.branchFrom != null && options.branchTo != null) {
    const res = await logicDb.query<{ Branch_Code: number; Branch_Name: string }>(
      `SELECT DISTINCT Branch_Code, Branch_Name FROM Branch_Mst WITH (NOLOCK) WHERE Branch_Code BETWEEN @branchFrom AND @branchTo ORDER BY Branch_Code`,
      { branchFrom: options.branchFrom, branchTo: options.branchTo }
    );
    return res.rows.map((r) => ({
      code: r.Branch_Code,
      name: r.Branch_Name || `Branch ${r.Branch_Code}`,
    }));
  }

  if (options.branchFrom != null) {
    const res = await logicDb.query<{ Branch_Code: number; Branch_Name: string }>(
      `SELECT DISTINCT Branch_Code, Branch_Name FROM Branch_Mst WITH (NOLOCK) WHERE Branch_Code >= @branchFrom ORDER BY Branch_Code`,
      { branchFrom: options.branchFrom }
    );
    return res.rows.map((r) => ({
      code: r.Branch_Code,
      name: r.Branch_Name || `Branch ${r.Branch_Code}`,
    }));
  }

  const minBranch = options.includeWarehouses ? 5000 : 5003;
  const res = await logicDb.query<{ Branch_Code: number; Branch_Name: string }>(
    `SELECT DISTINCT Branch_Code, Branch_Name FROM Branch_Mst WITH (NOLOCK) WHERE Branch_Code >= @minBranch ORDER BY Branch_Code`,
    { minBranch }
  );
  return res.rows.map((r) => ({
    code: r.Branch_Code,
    name: r.Branch_Name || `Branch ${r.Branch_Code}`,
  }));
}
