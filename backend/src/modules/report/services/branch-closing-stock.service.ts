import type { Response } from "express";
import ExcelJS from "exceljs";
import { Prisma } from "@prisma/client";
import prisma from "../../../database/prisma";
import {
  formatActiveFiltersSummary,
  prependActiveFiltersRow,
} from "../../../utils/excelActiveFilters";

export interface BranchClosingStockFilters {
  monthYear?: string;
  branchCode?: number;
  branches?: string | string[];
  states?: string | string[];
  cities?: string | string[];
  departments?: string | string[];
  categories?: string | string[];
  subcategories?: string | string[];
  status?: string | string[];
  sourcing?: string | string[];
  itemCode?: string;
  search?: string;
  page?: number;
  limit?: number;
}

function toArray(val?: string | string[]): string[] {
  if (!val) return [];
  const raw = Array.isArray(val) ? val : String(val).split(",");
  return raw.map((s) => s.trim()).filter(Boolean);
}

function buildWhereClause(
  monthYear: string,
  filters: BranchClosingStockFilters,
  options: { includeBranchSearch?: boolean; includeItemSearch?: boolean; branchCodeOverride?: number } = {}
): Prisma.Sql {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`mcs.month_year = ${monthYear}`,
    Prisma.sql`mcs.godown_code <> 28`,
    Prisma.sql`UPPER(ISNULL(it.department, '')) NOT LIKE 'ASSETS%'`,
  ];

  if (options.branchCodeOverride != null) {
    conditions.push(Prisma.sql`mcs.branch_code = ${Number(options.branchCodeOverride)}`);
  } else {
    const branches = toArray(filters.branches)
      .map((b) => Number(b))
      .filter((n) => !Number.isNaN(n));
    if (branches.length > 0) {
      conditions.push(Prisma.sql`mcs.branch_code IN (${Prisma.join(branches)})`);
    }

    const states = toArray(filters.states);
    if (states.length > 0) {
      conditions.push(Prisma.sql`bm.state IN (${Prisma.join(states)})`);
    }

    const cities = toArray(filters.cities);
    if (cities.length > 0) {
      conditions.push(Prisma.sql`bm.city IN (${Prisma.join(cities)})`);
    }
  }

  const departments = toArray(filters.departments);
  if (departments.length > 0) {
    conditions.push(Prisma.sql`it.department IN (${Prisma.join(departments)})`);
  }

  const categories = toArray(filters.categories);
  if (categories.length > 0) {
    conditions.push(Prisma.sql`it.category IN (${Prisma.join(categories)})`);
  }

  const subcategories = toArray(filters.subcategories);
  if (subcategories.length > 0) {
    conditions.push(Prisma.sql`it.sub_category IN (${Prisma.join(subcategories)})`);
  }

  const statusList = toArray(filters.status).map((s) => s.toUpperCase());
  if (statusList.length > 0) {
    conditions.push(Prisma.sql`UPPER(ISNULL(it.active_inactive, '')) IN (${Prisma.join(statusList)})`);
  }

  const sourcingList = toArray(filters.sourcing).map((s) => s.toUpperCase());
  if (sourcingList.length > 0) {
    conditions.push(Prisma.sql`UPPER(ISNULL(it.item_type, '')) IN (${Prisma.join(sourcingList)})`);
  }

  if (filters.itemCode && filters.itemCode.trim()) {
    const codePattern = `%${filters.itemCode.trim()}%`;
    conditions.push(Prisma.sql`mcs.user_code LIKE ${codePattern}`);
  }

  if (filters.search && filters.search.trim()) {
    const qPattern = `%${filters.search.trim()}%`;
    if (options.includeItemSearch) {
      conditions.push(Prisma.sql`(
        mcs.user_code LIKE ${qPattern}
        OR ISNULL(it.item_name, '') LIKE ${qPattern}
        OR ISNULL(it.item_desc, '') LIKE ${qPattern}
        OR ISNULL(it.category, '') LIKE ${qPattern}
        OR ISNULL(it.sub_category, '') LIKE ${qPattern}
        OR ISNULL(it.department, '') LIKE ${qPattern}
        OR ISNULL(it.brand, '') LIKE ${qPattern}
        OR ISNULL(it.supplier_name, '') LIKE ${qPattern}
      )`);
    } else if (options.includeBranchSearch) {
      conditions.push(Prisma.sql`(
        CAST(mcs.branch_code AS varchar(20)) LIKE ${qPattern}
        OR ISNULL(bm.branch_name, '') LIKE ${qPattern}
        OR ISNULL(bm.short_name, '') LIKE ${qPattern}
        OR ISNULL(bm.city, '') LIKE ${qPattern}
        OR ISNULL(bm.state, '') LIKE ${qPattern}
      )`);
    }
  }

  return Prisma.join(conditions, " AND ");
}

export async function getAvailableClosingStockMonths(): Promise<
  Array<{ monthYear: string; reportDate: string; branchCount: number }>
> {
  const rows = await prisma.$queryRaw<any[]>(Prisma.sql`
    SELECT
      month_year AS monthYear,
      CONVERT(varchar(10), MAX(report_date), 120) AS reportDate,
      COUNT(DISTINCT branch_code) AS branchCount
    FROM monthly_closing_stock WITH (NOLOCK)
    GROUP BY month_year
    ORDER BY month_year DESC;
  `);

  return (rows || []).map((r) => ({
    monthYear: String(r.monthYear),
    reportDate: String(r.reportDate || ""),
    branchCount: Number(r.branchCount || 0),
  }));
}

async function resolveMonthYear(requested?: string): Promise<{
  monthYear: string | null;
  reportDate: string | null;
  availableMonths: Array<{ monthYear: string; reportDate: string; branchCount: number }>;
}> {
  const availableMonths = await getAvailableClosingStockMonths();
  if (availableMonths.length === 0) {
    return { monthYear: null, reportDate: null, availableMonths: [] };
  }

  if (requested && /^\d{4}-\d{2}$/.test(requested)) {
    const match = availableMonths.find((m) => m.monthYear === requested);
    if (match) {
      return { monthYear: match.monthYear, reportDate: match.reportDate, availableMonths };
    }
  }

  // Prefer the latest month that has multi-branch data (all branches synced)
  const multiBranchMonth = availableMonths.find((m) => m.branchCount > 1) || availableMonths[0];

  return {
    monthYear: multiBranchMonth.monthYear,
    reportDate: multiBranchMonth.reportDate,
    availableMonths,
  };
}

export async function getBranchWiseClosingStockData(filters: BranchClosingStockFilters = {}) {
  const { monthYear, reportDate, availableMonths } = await resolveMonthYear(filters.monthYear);

  if (!monthYear) {
    return {
      monthYear: null,
      reportDate: null,
      availableMonths: [],
      rows: [],
      pinnedBottomRow: null,
      summaryMetrics: {
        totalBranches: 0,
        totalUniqueItems: 0,
        totalQty: 0,
        totalValBcp: 0,
        totalValSp: 0,
      },
    };
  }

  const whereSql = buildWhereClause(monthYear, filters, { includeBranchSearch: true });

  const [branchRows, overallTotalsRows] = await Promise.all([
    prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        mcs.branch_code AS branchCode,
        COALESCE(NULLIF(LTRIM(RTRIM(bm.branch_name)), ''), CONCAT('Branch ', mcs.branch_code)) AS branchName,
        bm.short_name AS shortName,
        bm.state AS state,
        bm.city AS city,
        bm.store_grade AS storeGrade,
        COUNT(DISTINCT mcs.user_code) AS uniqueItems,
        COUNT(DISTINCT mcs.godown_code) AS godownCount,
        SUM(mcs.cs_qty) AS csQty,
        SUM(mcs.cs_val_bcp) AS csValBcp,
        SUM(mcs.cs_val_sp) AS csValSp
      FROM monthly_closing_stock mcs WITH (NOLOCK)
      LEFT JOIN branch_master bm WITH (NOLOCK)
        ON mcs.branch_code = bm.branch_code
      LEFT JOIN items it WITH (NOLOCK)
        ON mcs.user_code = it.item_code
      WHERE ${whereSql}
      GROUP BY
        mcs.branch_code,
        bm.branch_name,
        bm.short_name,
        bm.state,
        bm.city,
        bm.store_grade
      ORDER BY SUM(mcs.cs_val_sp) DESC, mcs.branch_code ASC;
    `),
    prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        COUNT(DISTINCT mcs.branch_code) AS totalBranches,
        COUNT(DISTINCT mcs.user_code) AS totalUniqueItems,
        ISNULL(SUM(mcs.cs_qty), 0) AS totalQty,
        ISNULL(SUM(mcs.cs_val_bcp), 0) AS totalValBcp,
        ISNULL(SUM(mcs.cs_val_sp), 0) AS totalValSp
      FROM monthly_closing_stock mcs WITH (NOLOCK)
      LEFT JOIN branch_master bm WITH (NOLOCK)
        ON mcs.branch_code = bm.branch_code
      LEFT JOIN items it WITH (NOLOCK)
        ON mcs.user_code = it.item_code
      WHERE ${whereSql};
    `),
  ]);

  const rows = (branchRows || []).map((r, idx) => ({
    sno: idx + 1,
    branchCode: Number(r.branchCode),
    branchName: String(r.branchName || `Branch ${r.branchCode}`),
    shortName: r.shortName ? String(r.shortName) : "",
    state: r.state ? String(r.state) : "",
    city: r.city ? String(r.city) : "",
    storeGrade: r.storeGrade ? String(r.storeGrade) : "",
    uniqueItems: Number(r.uniqueItems || 0),
    godownCount: Number(r.godownCount || 0),
    csQty: Math.round(Number(r.csQty || 0) * 100) / 100,
    csValBcp: Math.round(Number(r.csValBcp || 0) * 100) / 100,
    csValSp: Math.round(Number(r.csValSp || 0) * 100) / 100,
  }));

  const tot = overallTotalsRows?.[0] || {};
  const summaryMetrics = {
    totalBranches: Number(tot.totalBranches || rows.length),
    totalUniqueItems: Number(tot.totalUniqueItems || 0),
    totalQty: Math.round(Number(tot.totalQty || 0) * 100) / 100,
    totalValBcp: Math.round(Number(tot.totalValBcp || 0) * 100) / 100,
    totalValSp: Math.round(Number(tot.totalValSp || 0) * 100) / 100,
  };

  const pinnedBottomRow =
    rows.length > 0
      ? {
          sno: "",
          branchCode: "",
          branchName: `GRAND TOTAL (${rows.length} Branches)`,
          shortName: "",
          state: "",
          city: "",
          storeGrade: "",
          uniqueItems: summaryMetrics.totalUniqueItems,
          godownCount: "",
          csQty: summaryMetrics.totalQty,
          csValBcp: summaryMetrics.totalValBcp,
          csValSp: summaryMetrics.totalValSp,
        }
      : null;

  return {
    monthYear,
    reportDate,
    availableMonths,
    rows,
    pinnedBottomRow,
    summaryMetrics,
  };
}

export async function getBranchItemWiseClosingStockData(
  branchCode: number,
  filters: BranchClosingStockFilters = {}
) {
  const { monthYear, reportDate, availableMonths } = await resolveMonthYear(filters.monthYear);

  const branchInfoRows = await prisma.$queryRaw<any[]>(Prisma.sql`
    SELECT TOP 1
      branch_code AS branchCode,
      branch_name AS branchName,
      short_name AS shortName,
      state,
      city,
      store_grade AS storeGrade
    FROM branch_master WITH (NOLOCK)
    WHERE branch_code = ${Number(branchCode)};
  `);

  const branchMeta = branchInfoRows?.[0]
    ? {
        branchCode: Number(branchInfoRows[0].branchCode),
        branchName: String(branchInfoRows[0].branchName || `Branch ${branchCode}`),
        shortName: branchInfoRows[0].shortName ? String(branchInfoRows[0].shortName) : "",
        state: branchInfoRows[0].state ? String(branchInfoRows[0].state) : "",
        city: branchInfoRows[0].city ? String(branchInfoRows[0].city) : "",
        storeGrade: branchInfoRows[0].storeGrade ? String(branchInfoRows[0].storeGrade) : "",
      }
    : {
        branchCode: Number(branchCode),
        branchName: `Branch ${branchCode}`,
        shortName: "",
        state: "",
        city: "",
        storeGrade: "",
      };

  if (!monthYear) {
    return {
      monthYear: null,
      reportDate: null,
      availableMonths: [],
      branch: branchMeta,
      rows: [],
      pinnedBottomRow: null,
      summaryMetrics: {
        totalRecords: 0,
        totalQty: 0,
        totalValBcp: 0,
        totalValSp: 0,
        currentPage: 1,
        totalPages: 0,
        hasMore: false,
        limit: filters.limit || 100,
      },
    };
  }

  const page = Math.max(1, Number(filters.page || 1));
  const limit = Math.min(2000, Math.max(1, Number(filters.limit || 100)));
  const offset = (page - 1) * limit;

  const whereSql = buildWhereClause(monthYear, filters, {
    includeItemSearch: true,
    branchCodeOverride: branchCode,
  });

  const [countAndTotalsRows, itemRows] = await Promise.all([
    prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        COUNT(*) AS totalRecords,
        ISNULL(SUM(agg.csQty), 0) AS totalQty,
        ISNULL(SUM(agg.csValBcp), 0) AS totalValBcp,
        ISNULL(SUM(agg.csValSp), 0) AS totalValSp
      FROM (
        SELECT
          mcs.user_code,
          mcs.item_det_code,
          SUM(mcs.cs_qty) AS csQty,
          SUM(mcs.cs_val_bcp) AS csValBcp,
          SUM(mcs.cs_val_sp) AS csValSp
        FROM monthly_closing_stock mcs WITH (NOLOCK)
        LEFT JOIN items it WITH (NOLOCK)
          ON mcs.user_code = it.item_code
        WHERE ${whereSql}
        GROUP BY mcs.user_code, mcs.item_det_code
      ) AS agg;
    `),
    prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        mcs.user_code AS userCode,
        mcs.item_det_code AS itemDetCode,
        COALESCE(NULLIF(LTRIM(RTRIM(it.item_name)), ''), mcs.user_code) AS itemName,
        ISNULL(it.item_desc, '') AS itemDesc,
        ISNULL(it.department, '') AS department,
        ISNULL(it.category, '') AS category,
        ISNULL(it.sub_category, '') AS subCategory,
        ISNULL(it.brand, '') AS brand,
        ISNULL(it.size, '') AS size,
        ISNULL(it.packing, '') AS packing,
        ISNULL(it.supplier_name, '') AS supplierName,
        ISNULL(it.item_type, '') AS itemType,
        ISNULL(it.active_inactive, '') AS activeInactive,
        MAX(mcs.godown_name) AS godownName,
        COUNT(DISTINCT mcs.godown_code) AS godownCount,
        MAX(ISNULL(mcs.item_bcp, ISNULL(it.basic_rate, 0))) AS itemBcp,
        MAX(ISNULL(mcs.item_sp, ISNULL(it.mrp, 0))) AS itemSp,
        SUM(mcs.cs_qty) AS csQty,
        SUM(mcs.cs_val_bcp) AS csValBcp,
        SUM(mcs.cs_val_sp) AS csValSp
      FROM monthly_closing_stock mcs WITH (NOLOCK)
      LEFT JOIN items it WITH (NOLOCK)
        ON mcs.user_code = it.item_code
      WHERE ${whereSql}
      GROUP BY
        mcs.user_code,
        mcs.item_det_code,
        it.item_name,
        it.item_desc,
        it.department,
        it.category,
        it.sub_category,
        it.brand,
        it.size,
        it.packing,
        it.supplier_name,
        it.item_type,
        it.active_inactive
      ORDER BY SUM(mcs.cs_val_sp) DESC, mcs.user_code ASC
      OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY;
    `),
  ]);

  const tot = countAndTotalsRows?.[0] || {};
  const totalRecords = Number(tot.totalRecords || 0);
  const totalPages = Math.ceil(totalRecords / limit);

  const rows = (itemRows || []).map((r, idx) => ({
    sno: offset + idx + 1,
    branchCode: branchMeta.branchCode,
    branchName: branchMeta.branchName,
    userCode: String(r.userCode || ""),
    itemDetCode: Number(r.itemDetCode || 0),
    itemName: String(r.itemName || ""),
    itemDesc: String(r.itemDesc || ""),
    department: String(r.department || ""),
    category: String(r.category || ""),
    subCategory: String(r.subCategory || ""),
    brand: String(r.brand || ""),
    size: String(r.size || ""),
    packing: String(r.packing || ""),
    supplierName: String(r.supplierName || ""),
    itemType: String(r.itemType || ""),
    activeInactive: String(r.activeInactive || ""),
    godownName:
      Number(r.godownCount || 0) > 1
        ? `${r.godownName || ""} (+${Number(r.godownCount) - 1})`
        : String(r.godownName || ""),
    itemBcp: Math.round(Number(r.itemBcp || 0) * 100) / 100,
    itemSp: Math.round(Number(r.itemSp || 0) * 100) / 100,
    csQty: Math.round(Number(r.csQty || 0) * 100) / 100,
    csValBcp: Math.round(Number(r.csValBcp || 0) * 100) / 100,
    csValSp: Math.round(Number(r.csValSp || 0) * 100) / 100,
  }));

  const summaryMetrics = {
    totalRecords,
    totalQty: Math.round(Number(tot.totalQty || 0) * 100) / 100,
    totalValBcp: Math.round(Number(tot.totalValBcp || 0) * 100) / 100,
    totalValSp: Math.round(Number(tot.totalValSp || 0) * 100) / 100,
    currentPage: page,
    totalPages,
    hasMore: page < totalPages,
    limit,
  };

  const pinnedBottomRow =
    totalRecords > 0
      ? {
          sno: "",
          userCode: "",
          itemName: `TOTAL (${totalRecords.toLocaleString()} Items)`,
          itemDesc: "",
          department: "",
          category: "",
          subCategory: "",
          brand: "",
          size: "",
          packing: "",
          supplierName: "",
          itemType: "",
          activeInactive: "",
          godownName: "",
          itemBcp: "",
          itemSp: "",
          csQty: summaryMetrics.totalQty,
          csValBcp: summaryMetrics.totalValBcp,
          csValSp: summaryMetrics.totalValSp,
        }
      : null;

  return {
    monthYear,
    reportDate,
    availableMonths,
    branch: branchMeta,
    rows,
    pinnedBottomRow,
    summaryMetrics,
  };
}

export async function exportBranchClosingStockExcelStream(
  res: Response,
  filters: BranchClosingStockFilters = {}
) {
  const workbook = new ExcelJS.Workbook();
  const isItemLevel = filters.branchCode != null && !Number.isNaN(Number(filters.branchCode));

  const filterSummary = formatActiveFiltersSummary([
    { label: "Month", value: filters.monthYear },
    { label: "Branch Code", value: filters.branchCode },
    { label: "Branches", value: filters.branches },
    { label: "States", value: filters.states },
    { label: "Cities", value: filters.cities },
    { label: "Departments", value: filters.departments },
    { label: "Categories", value: filters.categories },
    { label: "Subcategories", value: filters.subcategories },
    { label: "Status", value: filters.status },
    { label: "Sourcing", value: filters.sourcing },
    { label: "Item Code", value: filters.itemCode },
    { label: "Search", value: filters.search },
  ]);

  if (isItemLevel) {
    const result = await getBranchItemWiseClosingStockData(Number(filters.branchCode), {
      ...filters,
      page: 1,
      limit: 50000,
    });
    const sheet = workbook.addWorksheet(`Branch ${result.branch.branchCode} Items`);
    sheet.columns = [
      { header: "S.No", key: "sno", width: 8 },
      { header: "Branch Code", key: "branchCode", width: 14 },
      { header: "Branch Name", key: "branchName", width: 28 },
      { header: "Item Code", key: "userCode", width: 16 },
      { header: "Item Name", key: "itemName", width: 32 },
      { header: "Description", key: "itemDesc", width: 34 },
      { header: "Department", key: "department", width: 18 },
      { header: "Category", key: "category", width: 20 },
      { header: "Sub Category", key: "subCategory", width: 22 },
      { header: "Brand", key: "brand", width: 16 },
      { header: "Supplier", key: "supplierName", width: 26 },
      { header: "Sourcing", key: "itemType", width: 12 },
      { header: "Status", key: "activeInactive", width: 14 },
      { header: "Godown", key: "godownName", width: 20 },
      { header: "BCP", key: "itemBcp", width: 12 },
      { header: "MRP / SP", key: "itemSp", width: 12 },
      { header: "Closing Qty", key: "csQty", width: 14 },
      { header: "Closing Val (BCP)", key: "csValBcp", width: 18 },
      { header: "Closing Val (SP)", key: "csValSp", width: 18 },
    ];
    sheet.getRow(1).font = { bold: true };
    result.rows.forEach((r) => sheet.addRow(r));
    if (result.pinnedBottomRow) {
      const totalRow = sheet.addRow(result.pinnedBottomRow);
      totalRow.font = { bold: true };
    }
    prependActiveFiltersRow(sheet, filterSummary, sheet.columns.length);

    const fileName = `branch_${result.branch.branchCode}_closing_stock_${result.monthYear || "report"}.xlsx`;
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    await workbook.xlsx.write(res);
    res.end();
    return;
  }

  const result = await getBranchWiseClosingStockData(filters);
  const sheet = workbook.addWorksheet("Branch Wise Closing Stock");
  sheet.columns = [
    { header: "S.No", key: "sno", width: 8 },
    { header: "Branch Code", key: "branchCode", width: 14 },
    { header: "Branch Name", key: "branchName", width: 32 },
    { header: "Short Name", key: "shortName", width: 16 },
    { header: "State", key: "state", width: 18 },
    { header: "City", key: "city", width: 18 },
    { header: "Grade", key: "storeGrade", width: 10 },
    { header: "Unique Items", key: "uniqueItems", width: 14 },
    { header: "Godowns", key: "godownCount", width: 10 },
    { header: "Closing Qty", key: "csQty", width: 16 },
    { header: "Closing Val (BCP)", key: "csValBcp", width: 20 },
    { header: "Closing Val (SP)", key: "csValSp", width: 20 },
  ];
  sheet.getRow(1).font = { bold: true };
  result.rows.forEach((r) => sheet.addRow(r));
  if (result.pinnedBottomRow) {
    const totalRow = sheet.addRow(result.pinnedBottomRow);
    totalRow.font = { bold: true };
  }
  prependActiveFiltersRow(sheet, filterSummary, sheet.columns.length);

  const fileName = `branch_wise_closing_stock_${result.monthYear || "report"}.xlsx`;
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  await workbook.xlsx.write(res);
  res.end();
}

export type ClosingStockDimension = "department" | "subcategory" | "scheme";

const SCHEME_APPLY_SQL = `
  OUTER APPLY (
    SELECT TOP 1
      sm.schm_type,
      sm.schm_camp_grp,
      sm.schm_camp_nm,
      sm.group_name,
      sm.reg_status
    FROM scheme_master sm WITH (NOLOCK)
    WHERE sm.itm_code = mcs.user_code
      AND (sm.branch_code IS NULL OR sm.branch_code = 0 OR sm.branch_code = mcs.branch_code)
    ORDER BY
      CASE WHEN sm.branch_code = mcs.branch_code THEN 0 ELSE 1 END,
      CASE WHEN LOWER(ISNULL(sm.reg_status, '')) = 'active' THEN 0 ELSE 1 END,
      sm.id DESC
  ) sm
`;

const SCHEME_NAME_EXPR = `COALESCE(NULLIF(LTRIM(RTRIM(sm.schm_camp_grp)), ''), NULLIF(LTRIM(RTRIM(sm.schm_camp_nm)), ''), NULLIF(LTRIM(RTRIM(sm.group_name)), ''), 'NO SCHEME')`;
const DEPT_NAME_EXPR = `COALESCE(NULLIF(LTRIM(RTRIM(it.department)), ''), 'UNASSIGNED')`;
const SUBCAT_NAME_EXPR = `COALESCE(NULLIF(LTRIM(RTRIM(it.sub_category)), ''), 'UNASSIGNED')`;

function getDimensionSqlMeta(dimension: ClosingStockDimension) {
  if (dimension === "department") {
    return {
      keyExpr: DEPT_NAME_EXPR,
      extraJoin: "",
      selectCols: `${DEPT_NAME_EXPR} AS groupKey, ${DEPT_NAME_EXPR} AS groupName`,
      groupByCols: DEPT_NAME_EXPR,
      searchCols: [DEPT_NAME_EXPR],
    };
  }
  if (dimension === "subcategory") {
    return {
      keyExpr: SUBCAT_NAME_EXPR,
      extraJoin: "",
      selectCols: `${SUBCAT_NAME_EXPR} AS groupKey, ${SUBCAT_NAME_EXPR} AS groupName, MAX(ISNULL(it.category, '')) AS category, MAX(ISNULL(it.department, '')) AS department`,
      groupByCols: SUBCAT_NAME_EXPR,
      searchCols: [SUBCAT_NAME_EXPR, "ISNULL(it.category, '')", "ISNULL(it.department, '')"],
    };
  }
  return {
    keyExpr: SCHEME_NAME_EXPR,
    extraJoin: SCHEME_APPLY_SQL,
    selectCols: `${SCHEME_NAME_EXPR} AS groupKey, ${SCHEME_NAME_EXPR} AS groupName, MAX(ISNULL(sm.schm_type, '')) AS schmType, MAX(ISNULL(sm.reg_status, '')) AS regStatus`,
    groupByCols: SCHEME_NAME_EXPR,
    searchCols: [SCHEME_NAME_EXPR, "ISNULL(sm.schm_type, '')", "ISNULL(sm.reg_status, '')"],
  };
}

export async function getClosingStockDimensionSummary(
  dimension: ClosingStockDimension,
  filters: BranchClosingStockFilters = {}
) {
  const { monthYear, reportDate, availableMonths } = await resolveMonthYear(filters.monthYear);
  if (!monthYear) {
    return {
      monthYear: null,
      reportDate: null,
      availableMonths: [],
      rows: [],
      pinnedBottomRow: null,
      summaryMetrics: {
        totalGroups: 0,
        totalUniqueItems: 0,
        totalQty: 0,
        totalValBcp: 0,
        totalValSp: 0,
      },
    };
  }

  const meta = getDimensionSqlMeta(dimension);
  const baseWhere = buildWhereClause(monthYear, filters, {});
  const searchPattern = filters.search && filters.search.trim() ? `%${filters.search.trim()}%` : null;
  const searchCond = searchPattern
    ? Prisma.sql` AND (${Prisma.join(
        meta.searchCols.map((c) => Prisma.sql`${Prisma.raw(c)} LIKE ${searchPattern}`),
        " OR "
      )})`
    : Prisma.empty;
  const whereSql = Prisma.sql`${baseWhere}${searchCond}`;
  const selectColsSql = Prisma.raw(meta.selectCols);
  const extraJoinSql = Prisma.raw(meta.extraJoin);
  const groupByColsSql = Prisma.raw(meta.groupByCols);
  const keyExprSql = Prisma.raw(meta.keyExpr);

  const [groupRows, totalsRows] = await Promise.all([
    prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        ${selectColsSql},
        COUNT(DISTINCT mcs.branch_code) AS uniqueBranches,
        COUNT(DISTINCT mcs.user_code) AS uniqueItems,
        SUM(mcs.cs_qty) AS csQty,
        SUM(mcs.cs_val_bcp) AS csValBcp,
        SUM(mcs.cs_val_sp) AS csValSp
      FROM monthly_closing_stock mcs WITH (NOLOCK)
      LEFT JOIN branch_master bm WITH (NOLOCK)
        ON mcs.branch_code = bm.branch_code
      LEFT JOIN items it WITH (NOLOCK)
        ON mcs.user_code = it.item_code
      ${extraJoinSql}
      WHERE ${whereSql}
      GROUP BY ${groupByColsSql}
      ORDER BY SUM(mcs.cs_val_sp) DESC, ${groupByColsSql} ASC;
    `),
    prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        COUNT(DISTINCT ${keyExprSql}) AS totalGroups,
        COUNT(DISTINCT mcs.user_code) AS totalUniqueItems,
        ISNULL(SUM(mcs.cs_qty), 0) AS totalQty,
        ISNULL(SUM(mcs.cs_val_bcp), 0) AS totalValBcp,
        ISNULL(SUM(mcs.cs_val_sp), 0) AS totalValSp
      FROM monthly_closing_stock mcs WITH (NOLOCK)
      LEFT JOIN branch_master bm WITH (NOLOCK)
        ON mcs.branch_code = bm.branch_code
      LEFT JOIN items it WITH (NOLOCK)
        ON mcs.user_code = it.item_code
      ${extraJoinSql}
      WHERE ${whereSql};
    `),
  ]);

  const rows = (groupRows || []).map((r, idx) => ({
    sno: idx + 1,
    groupKey: String(r.groupKey || ""),
    groupName: String(r.groupName || ""),
    category: r.category ? String(r.category) : "",
    department: r.department ? String(r.department) : "",
    schmType: r.schmType ? String(r.schmType) : "",
    regStatus: r.regStatus ? String(r.regStatus) : "",
    uniqueBranches: Number(r.uniqueBranches || 0),
    uniqueItems: Number(r.uniqueItems || 0),
    csQty: Math.round(Number(r.csQty || 0) * 100) / 100,
    csValBcp: Math.round(Number(r.csValBcp || 0) * 100) / 100,
    csValSp: Math.round(Number(r.csValSp || 0) * 100) / 100,
  }));

  const tot = totalsRows?.[0] || {};
  const summaryMetrics = {
    totalGroups: Number(tot.totalGroups || rows.length),
    totalUniqueItems: Number(tot.totalUniqueItems || 0),
    totalQty: Math.round(Number(tot.totalQty || 0) * 100) / 100,
    totalValBcp: Math.round(Number(tot.totalValBcp || 0) * 100) / 100,
    totalValSp: Math.round(Number(tot.totalValSp || 0) * 100) / 100,
  };

  const pinnedBottomRow =
    rows.length > 0
      ? {
          sno: "",
          groupKey: "",
          groupName: `GRAND TOTAL (${rows.length})`,
          category: "",
          department: "",
          schmType: "",
          regStatus: "",
          uniqueBranches: "",
          uniqueItems: summaryMetrics.totalUniqueItems,
          csQty: summaryMetrics.totalQty,
          csValBcp: summaryMetrics.totalValBcp,
          csValSp: summaryMetrics.totalValSp,
        }
      : null;

  return {
    monthYear,
    reportDate,
    availableMonths,
    rows,
    pinnedBottomRow,
    summaryMetrics,
  };
}

export async function getClosingStockDimensionItems(
  dimension: ClosingStockDimension,
  groupKey: string,
  filters: BranchClosingStockFilters = {}
) {
  const { monthYear, reportDate, availableMonths } = await resolveMonthYear(filters.monthYear);
  if (!monthYear) {
    return {
      monthYear: null,
      reportDate: null,
      availableMonths: [],
      groupKey,
      rows: [],
      pinnedBottomRow: null,
      summaryMetrics: {
        totalRecords: 0,
        totalQty: 0,
        totalValBcp: 0,
        totalValSp: 0,
        currentPage: 1,
        totalPages: 0,
        hasMore: false,
        limit: filters.limit || 100,
      },
    };
  }

  const page = Math.max(1, Number(filters.page || 1));
  const limit = Math.min(2000, Math.max(1, Number(filters.limit || 100)));
  const offset = (page - 1) * limit;

  const meta = getDimensionSqlMeta(dimension);
  const baseWhere = buildWhereClause(monthYear, filters, { includeItemSearch: true });
  const whereSql = Prisma.sql`${baseWhere} AND ${Prisma.raw(meta.keyExpr)} = ${groupKey}`;
  const extraJoinSql = Prisma.raw(meta.extraJoin);

  const [countAndTotalsRows, itemRows] = await Promise.all([
    prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        COUNT(*) AS totalRecords,
        ISNULL(SUM(agg.csQty), 0) AS totalQty,
        ISNULL(SUM(agg.csValBcp), 0) AS totalValBcp,
        ISNULL(SUM(agg.csValSp), 0) AS totalValSp
      FROM (
        SELECT
          mcs.user_code,
          mcs.item_det_code,
          SUM(mcs.cs_qty) AS csQty,
          SUM(mcs.cs_val_bcp) AS csValBcp,
          SUM(mcs.cs_val_sp) AS csValSp
        FROM monthly_closing_stock mcs WITH (NOLOCK)
        LEFT JOIN items it WITH (NOLOCK)
          ON mcs.user_code = it.item_code
        ${extraJoinSql}
        WHERE ${whereSql}
        GROUP BY mcs.user_code, mcs.item_det_code
      ) AS agg;
    `),
    prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        mcs.user_code AS userCode,
        mcs.item_det_code AS itemDetCode,
        COALESCE(NULLIF(LTRIM(RTRIM(it.item_name)), ''), mcs.user_code) AS itemName,
        ISNULL(it.item_desc, '') AS itemDesc,
        ISNULL(it.department, '') AS department,
        ISNULL(it.category, '') AS category,
        ISNULL(it.sub_category, '') AS subCategory,
        ISNULL(it.brand, '') AS brand,
        ISNULL(it.supplier_name, '') AS supplierName,
        ISNULL(it.item_type, '') AS itemType,
        ISNULL(it.active_inactive, '') AS activeInactive,
        COUNT(DISTINCT mcs.branch_code) AS branchCount,
        MAX(mcs.godown_name) AS godownName,
        COUNT(DISTINCT mcs.godown_code) AS godownCount,
        MAX(ISNULL(mcs.item_bcp, ISNULL(it.basic_rate, 0))) AS itemBcp,
        MAX(ISNULL(mcs.item_sp, ISNULL(it.mrp, 0))) AS itemSp,
        SUM(mcs.cs_qty) AS csQty,
        SUM(mcs.cs_val_bcp) AS csValBcp,
        SUM(mcs.cs_val_sp) AS csValSp
      FROM monthly_closing_stock mcs WITH (NOLOCK)
      LEFT JOIN items it WITH (NOLOCK)
        ON mcs.user_code = it.item_code
      ${extraJoinSql}
      WHERE ${whereSql}
      GROUP BY
        mcs.user_code,
        mcs.item_det_code,
        it.item_name,
        it.item_desc,
        it.department,
        it.category,
        it.sub_category,
        it.brand,
        it.supplier_name,
        it.item_type,
        it.active_inactive
      ORDER BY SUM(mcs.cs_val_sp) DESC, mcs.user_code ASC
      OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY;
    `),
  ]);

  const tot = countAndTotalsRows?.[0] || {};
  const totalRecords = Number(tot.totalRecords || 0);
  const totalPages = Math.ceil(totalRecords / limit);

  const rows = (itemRows || []).map((r, idx) => ({
    sno: offset + idx + 1,
    userCode: String(r.userCode || ""),
    itemDetCode: Number(r.itemDetCode || 0),
    itemName: String(r.itemName || ""),
    itemDesc: String(r.itemDesc || ""),
    department: String(r.department || ""),
    category: String(r.category || ""),
    subCategory: String(r.subCategory || ""),
    brand: String(r.brand || ""),
    supplierName: String(r.supplierName || ""),
    itemType: String(r.itemType || ""),
    activeInactive: String(r.activeInactive || ""),
    branchCount: Number(r.branchCount || 0),
    godownName:
      Number(r.godownCount || 0) > 1
        ? `${r.godownName || ""} (+${Number(r.godownCount) - 1})`
        : String(r.godownName || ""),
    itemBcp: Math.round(Number(r.itemBcp || 0) * 100) / 100,
    itemSp: Math.round(Number(r.itemSp || 0) * 100) / 100,
    csQty: Math.round(Number(r.csQty || 0) * 100) / 100,
    csValBcp: Math.round(Number(r.csValBcp || 0) * 100) / 100,
    csValSp: Math.round(Number(r.csValSp || 0) * 100) / 100,
  }));

  const summaryMetrics = {
    totalRecords,
    totalQty: Math.round(Number(tot.totalQty || 0) * 100) / 100,
    totalValBcp: Math.round(Number(tot.totalValBcp || 0) * 100) / 100,
    totalValSp: Math.round(Number(tot.totalValSp || 0) * 100) / 100,
    currentPage: page,
    totalPages,
    hasMore: page < totalPages,
    limit,
  };

  const pinnedBottomRow =
    totalRecords > 0
      ? {
          sno: "",
          userCode: "",
          itemName: `TOTAL (${totalRecords.toLocaleString()} Items)`,
          itemDesc: "",
          department: "",
          category: "",
          subCategory: "",
          brand: "",
          supplierName: "",
          itemType: "",
          activeInactive: "",
          branchCount: "",
          godownName: "",
          itemBcp: "",
          itemSp: "",
          csQty: summaryMetrics.totalQty,
          csValBcp: summaryMetrics.totalValBcp,
          csValSp: summaryMetrics.totalValSp,
        }
      : null;

  return {
    monthYear,
    reportDate,
    availableMonths,
    groupKey,
    rows,
    pinnedBottomRow,
    summaryMetrics,
  };
}

export async function exportClosingStockDimensionExcelStream(
  res: Response,
  dimension: ClosingStockDimension,
  filters: BranchClosingStockFilters & { groupKey?: string } = {}
) {
  const workbook = new ExcelJS.Workbook();
  const filterSummary = formatActiveFiltersSummary([
    { label: "Dimension", value: dimension.toUpperCase() },
    { label: "Group", value: filters.groupKey },
    { label: "Month", value: filters.monthYear },
    { label: "Branches", value: filters.branches },
    { label: "States", value: filters.states },
    { label: "Cities", value: filters.cities },
    { label: "Departments", value: filters.departments },
    { label: "Categories", value: filters.categories },
    { label: "Subcategories", value: filters.subcategories },
    { label: "Status", value: filters.status },
    { label: "Sourcing", value: filters.sourcing },
    { label: "Item Code", value: filters.itemCode },
    { label: "Search", value: filters.search },
  ]);
  if (filters.groupKey) {
    const result = await getClosingStockDimensionItems(dimension, filters.groupKey, {
      ...filters,
      page: 1,
      limit: 50000,
    });
    const sheet = workbook.addWorksheet(`${dimension} Items`);
    sheet.columns = [
      { header: "S.No", key: "sno", width: 8 },
      { header: "Item Code", key: "userCode", width: 16 },
      { header: "Item Name", key: "itemName", width: 32 },
      { header: "Description", key: "itemDesc", width: 34 },
      { header: "Department", key: "department", width: 18 },
      { header: "Category", key: "category", width: 20 },
      { header: "Sub Category", key: "subCategory", width: 22 },
      { header: "Brand", key: "brand", width: 16 },
      { header: "Supplier", key: "supplierName", width: 26 },
      { header: "Sourcing", key: "itemType", width: 12 },
      { header: "Status", key: "activeInactive", width: 14 },
      { header: "Branches", key: "branchCount", width: 12 },
      { header: "BCP", key: "itemBcp", width: 12 },
      { header: "SP", key: "itemSp", width: 12 },
      { header: "Closing Qty", key: "csQty", width: 14 },
      { header: "Closing Val (BCP)", key: "csValBcp", width: 18 },
      { header: "Closing Val (SP)", key: "csValSp", width: 18 },
    ];
    sheet.getRow(1).font = { bold: true };
    result.rows.forEach((r) => sheet.addRow(r));
    if (result.pinnedBottomRow) {
      const totalRow = sheet.addRow(result.pinnedBottomRow);
      totalRow.font = { bold: true };
    }
    prependActiveFiltersRow(sheet, filterSummary, sheet.columns.length);
    const fileName = `${dimension}_closing_stock_items_${result.monthYear || "report"}.xlsx`;
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    await workbook.xlsx.write(res);
    res.end();
    return;
  }

  const result = await getClosingStockDimensionSummary(dimension, filters);
  const sheet = workbook.addWorksheet(`${dimension} Closing Stock`);
  sheet.columns = [
    { header: "S.No", key: "sno", width: 8 },
    { header: dimension.toUpperCase(), key: "groupName", width: 32 },
    ...(dimension === "subcategory"
      ? [
          { header: "Category", key: "category", width: 22 },
          { header: "Department", key: "department", width: 20 },
        ]
      : []),
    ...(dimension === "scheme"
      ? [
          { header: "Type", key: "schmType", width: 14 },
          { header: "Status", key: "regStatus", width: 14 },
        ]
      : []),
    { header: "Branches", key: "uniqueBranches", width: 12 },
    { header: "Unique Items", key: "uniqueItems", width: 14 },
    { header: "Closing Qty", key: "csQty", width: 16 },
    { header: "Closing Val (BCP)", key: "csValBcp", width: 20 },
    { header: "Closing Val (SP)", key: "csValSp", width: 20 },
  ];
  sheet.getRow(1).font = { bold: true };
  result.rows.forEach((r) => sheet.addRow(r));
  if (result.pinnedBottomRow) {
    const totalRow = sheet.addRow(result.pinnedBottomRow);
    totalRow.font = { bold: true };
  }
  prependActiveFiltersRow(sheet, filterSummary, sheet.columns.length);
  const fileName = `${dimension}_wise_closing_stock_${result.monthYear || "report"}.xlsx`;
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  await workbook.xlsx.write(res);
  res.end();
}
