import { Prisma } from "@prisma/client";
import { Response } from "express";
import ExcelJS from "exceljs";
import prisma from "../../../database/prisma";
import { summaryCache } from "../../../utils/cache";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../utils/excelActiveFilters";

export interface BranchMonthlySaleFilters {
  monthYear?: string;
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

import { finToCalendar } from "./dept-sale-comparison.service";

const MONTH_NAMES = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];

function formatFinYearMonth(ym: number): string {
  const finYear = Math.floor(ym / 100);
  const finMonthNo = ym % 100;
  const { calendarYear, calendarMonth } = finToCalendar(finYear, finMonthNo);
  const mName = MONTH_NAMES[calendarMonth - 1] || String(calendarMonth).padStart(2, "0");
  return `${mName}-${calendarYear}`;
}

export function parseMonthYearToInt(raw?: string): number | null {
  if (!raw || !raw.trim()) return null;
  const s = raw.trim().toUpperCase();
  if (/^\d{6}$/.test(s)) return Number(s);

  let calendarYear: number | null = null;
  let calendarMonth: number | null = null;

  const ymMatch = s.match(/^(\d{4})[-_](\d{1,2})$/);
  if (ymMatch) {
    calendarYear = Number(ymMatch[1]);
    calendarMonth = Number(ymMatch[2]);
  } else {
    const textMatch = s.match(/^(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[-_ ]?(\d{4})$/);
    if (textMatch) {
      calendarMonth = MONTH_NAMES.indexOf(textMatch[1]) + 1;
      calendarYear = Number(textMatch[2]);
    }
  }

  if (calendarYear && calendarMonth && calendarMonth >= 1 && calendarMonth <= 12) {
    const finYear = calendarMonth >= 4 ? calendarYear : calendarYear - 1;
    const finMonthNo = calendarMonth >= 4 ? calendarMonth - 3 : calendarMonth + 9;
    return finYear * 100 + finMonthNo;
  }

  return null;
}

function parseArrayParam(val?: string | string[]): string[] {
  if (!val) return [];
  const raw = Array.isArray(val) ? val : [val];
  return raw
    .flatMap((v) => String(v).split(","))
    .map((v) => v.trim())
    .filter(Boolean);
}

function getFinMonthCalendarRange(finYearMonth: number): {
  startDate: string;
  nextDay: string;
} {
  const finYear = Math.floor(finYearMonth / 100);
  const finMonthNo = finYearMonth % 100;
  const { calendarYear, calendarMonth } = finToCalendar(finYear, finMonthNo);
  const startDate = `${calendarYear}-${String(calendarMonth).padStart(2, "0")}-01`;
  const nextMonthYear = calendarMonth === 12 ? calendarYear + 1 : calendarYear;
  const nextMonth = calendarMonth === 12 ? 1 : calendarMonth + 1;
  const nextDay = `${nextMonthYear}-${String(nextMonth).padStart(2, "0")}-01`;
  return { startDate, nextDay };
}

export async function resolveSaleSourceForMonth(
  finYearMonth: number
): Promise<"agg_sale_day" | "agg_sale_month"> {
  const { startDate, nextDay } = getFinMonthCalendarRange(finYearMonth);
  const [asmRows, asdRows] = await Promise.all([
    prisma.$queryRaw<Array<{ totalQty: number }>>(Prisma.sql`
      SELECT COALESCE(SUM(sale_qty), 0) AS totalQty
      FROM agg_sale_month WITH (NOLOCK)
      WHERE fin_year_month = ${finYearMonth}
    `),
    prisma.$queryRaw<Array<{ totalQty: number }>>(Prisma.sql`
      SELECT COALESCE(SUM(sale_qty), 0) AS totalQty
      FROM agg_sale_day WITH (NOLOCK)
      WHERE sale_date >= ${startDate} AND sale_date < ${nextDay}
    `),
  ]);

  const asmQty = Number(asmRows[0]?.totalQty || 0);
  const asdQty = Number(asdRows[0]?.totalQty || 0);
  return asdQty > asmQty ? "agg_sale_day" : "agg_sale_month";
}

export async function getAvailableSaleMonths() {
  const cacheKey = "branch_monthly_sale:months";
  const cached = summaryCache.get(cacheKey) as
    | Array<{ monthYear: string; finYearMonth: number }>
    | undefined;
  if (cached) return cached;

  const [asmRows, asdRows] = await Promise.all([
    prisma.$queryRaw<Array<{ finYearMonth: number }>>(Prisma.sql`
      SELECT DISTINCT fin_year_month AS finYearMonth
      FROM agg_sale_month WITH (NOLOCK)
      WHERE fin_month_no BETWEEN 1 AND 12
    `),
    prisma.$queryRaw<Array<{ finYearMonth: number }>>(Prisma.sql`
      SELECT DISTINCT fin_year_month AS finYearMonth
      FROM agg_sale_day WITH (NOLOCK)
      WHERE fin_month_no BETWEEN 1 AND 12
    `),
  ]);

  const uniqueMonths = new Set<number>();
  for (const r of asmRows || []) uniqueMonths.add(Number(r.finYearMonth));
  for (const r of asdRows || []) uniqueMonths.add(Number(r.finYearMonth));

  const months = Array.from(uniqueMonths)
    .filter((ym) => !Number.isNaN(ym) && ym > 0)
    .sort((a, b) => b - a)
    .map((finYearMonth) => ({
      finYearMonth,
      monthYear: formatFinYearMonth(finYearMonth),
    }));
  summaryCache.set(cacheKey, months);
  return months;
}

export function buildSaleWhereSql(
  finYearMonth: number,
  filters: BranchMonthlySaleFilters,
  branchCodeOverride?: number,
  source: "agg_sale_month" | "agg_sale_day" = "agg_sale_month"
): Prisma.Sql {
  const conditions: Prisma.Sql[] = [];
  if (source === "agg_sale_day") {
    const { startDate, nextDay } = getFinMonthCalendarRange(finYearMonth);
    conditions.push(Prisma.sql`a.sale_date >= ${startDate} AND a.sale_date < ${nextDay}`);
  } else {
    conditions.push(Prisma.sql`a.fin_year_month = ${finYearMonth}`);
  }

  if (branchCodeOverride !== undefined) {
    conditions.push(Prisma.sql`a.store_code = ${branchCodeOverride}`);
  } else {
    const branches = parseArrayParam(filters.branches)
      .map(Number)
      .filter((n) => !Number.isNaN(n) && n > 0);
    if (branches.length > 0) {
      conditions.push(Prisma.sql`a.store_code IN (${Prisma.join(branches)})`);
    }
  }

  const states = parseArrayParam(filters.states);
  if (states.length > 0) {
    conditions.push(Prisma.sql`b.state IN (${Prisma.join(states)})`);
  }

  const cities = parseArrayParam(filters.cities);
  if (cities.length > 0) {
    conditions.push(Prisma.sql`b.city IN (${Prisma.join(cities)})`);
  }

  const depts = parseArrayParam(filters.departments);
  if (depts.length > 0) {
    conditions.push(Prisma.sql`i.department IN (${Prisma.join(depts)})`);
  }

  const cats = parseArrayParam(filters.categories);
  if (cats.length > 0) {
    conditions.push(Prisma.sql`i.category IN (${Prisma.join(cats)})`);
  }

  const subcats = parseArrayParam(filters.subcategories);
  if (subcats.length > 0) {
    conditions.push(Prisma.sql`i.sub_category IN (${Prisma.join(subcats)})`);
  }

  const statuses = parseArrayParam(filters.status);
  if (statuses.length > 0) {
    conditions.push(Prisma.sql`i.active_inactive IN (${Prisma.join(statuses)})`);
  }

  const sourcing = parseArrayParam(filters.sourcing);
  if (sourcing.length > 0) {
    conditions.push(Prisma.sql`i.exp_imp_sur IN (${Prisma.join(sourcing)})`);
  }

  if (filters.itemCode?.trim()) {
    const codeLike = `%${filters.itemCode.trim()}%`;
    conditions.push(Prisma.sql`a.item_code LIKE ${codeLike}`);
  }

  if (filters.search?.trim()) {
    const q = `%${filters.search.trim()}%`;
    conditions.push(
      Prisma.sql`(a.item_code LIKE ${q} OR i.item_name LIKE ${q} OR b.branch_name LIKE ${q})`
    );
  }

  return Prisma.join(conditions, " AND ");
}

export async function getBranchWiseMonthlySaleData(filters: BranchMonthlySaleFilters) {
  const availableMonths = await getAvailableSaleMonths();
  if (availableMonths.length === 0) {
    return {
      monthYear: null,
      finYearMonth: null,
      availableMonths: [],
      rows: [],
      pinnedBottomRow: null,
      summaryMetrics: {
        totalBranches: 0,
        totalUniqueItems: 0,
        totalQty: 0,
        totalGrossSale: 0,
        totalDiscount: 0,
        totalNetSale: 0,
        totalCogs: 0,
        totalMargin: 0,
      },
    };
  }

  const requestedInt = parseMonthYearToInt(filters.monthYear);
  const selectedMonthObj =
    availableMonths.find((m) => m.finYearMonth === requestedInt) || availableMonths[0];

  const cacheKey = `branch_monthly_sale:branches:${selectedMonthObj.finYearMonth}:${JSON.stringify(filters)}`;
  const cached = summaryCache.get(cacheKey);
  if (cached) return cached;

  const source = await resolveSaleSourceForMonth(selectedMonthObj.finYearMonth);
  const whereSql = buildSaleWhereSql(
    selectedMonthObj.finYearMonth,
    filters,
    undefined,
    source
  );

  const rawRows = await prisma.$queryRaw<
    Array<{
      branchCode: number;
      branchName: string | null;
      shortName: string | null;
      state: string | null;
      city: string | null;
      storeGrade: string | null;
      uniqueItems: number;
      saleQty: number;
      grossSaleValue: number;
      discountValue: number;
      netSaleInclCoupon: number;
      cogsValue: number;
      marginValueInclCoupon: number;
    }>
  >(Prisma.sql`
    SELECT
      a.store_code AS branchCode,
      MAX(COALESCE(b.branch_name, CONCAT('Branch ', a.store_code))) AS branchName,
      MAX(COALESCE(b.short_name, '')) AS shortName,
      MAX(COALESCE(b.state, '')) AS state,
      MAX(COALESCE(b.city, '')) AS city,
      MAX(COALESCE(b.store_grade, '')) AS storeGrade,
      COUNT(DISTINCT a.item_code) AS uniqueItems,
      SUM(a.sale_qty) AS saleQty,
      SUM(a.gross_sale_value) AS grossSaleValue,
      SUM(a.discount_value) AS discountValue,
      SUM(a.net_sale_value) AS netSaleInclCoupon,
      SUM(a.cogs_value) AS cogsValue,
      SUM(a.margin_value_incl_coupon) AS marginValueInclCoupon
    FROM ${Prisma.raw(source)} a WITH (NOLOCK)
    LEFT JOIN branch_master b WITH (NOLOCK) ON a.store_code = b.branch_code
    LEFT JOIN items i WITH (NOLOCK) ON a.item_code = i.item_code
    WHERE ${whereSql}
    GROUP BY a.store_code
    ORDER BY SUM(a.net_sale_value) DESC
  `);

  let totalUniqueItems = 0;
  let totalQty = 0;
  let totalGrossSale = 0;
  let totalDiscount = 0;
  let totalNetSale = 0;
  let totalCogs = 0;
  let totalMargin = 0;

  const rows = rawRows.map((r, idx) => {
    const uniqueItems = Number(r.uniqueItems || 0);
    const saleQty = Number(r.saleQty || 0);
    const grossSaleValue = Number(r.grossSaleValue || 0);
    const discountValue = Number(r.discountValue || 0);
    const netSaleInclCoupon = Number(r.netSaleInclCoupon || 0);
    const cogsValue = Number(r.cogsValue || 0);
    const marginValueInclCoupon = Number(r.marginValueInclCoupon || 0);
    const marginPercent =
      netSaleInclCoupon > 0 ? (marginValueInclCoupon / netSaleInclCoupon) * 100 : 0;

    totalUniqueItems += uniqueItems;
    totalQty += saleQty;
    totalGrossSale += grossSaleValue;
    totalDiscount += discountValue;
    totalNetSale += netSaleInclCoupon;
    totalCogs += cogsValue;
    totalMargin += marginValueInclCoupon;

    return {
      sno: idx + 1,
      branchCode: Number(r.branchCode),
      branchName: r.branchName || `Branch ${r.branchCode}`,
      shortName: r.shortName || "",
      state: r.state || "",
      city: r.city || "",
      storeGrade: r.storeGrade || "",
      uniqueItems,
      saleQty,
      grossSaleValue,
      discountValue,
      netSaleInclCoupon,
      cogsValue,
      marginValueInclCoupon,
      marginPercent,
    };
  });

  const pinnedBottomRow =
    rows.length > 0
      ? {
          sno: null,
          branchCode: null,
          branchName: `TOTAL (${rows.length} BRANCHES)`,
          shortName: "",
          state: "",
          city: "",
          storeGrade: "",
          uniqueItems: totalUniqueItems,
          saleQty: totalQty,
          grossSaleValue: totalGrossSale,
          discountValue: totalDiscount,
          netSaleInclCoupon: totalNetSale,
          cogsValue: totalCogs,
          marginValueInclCoupon: totalMargin,
          marginPercent: totalNetSale > 0 ? (totalMargin / totalNetSale) * 100 : 0,
        }
      : null;

  const result = {
    monthYear: selectedMonthObj.monthYear,
    finYearMonth: selectedMonthObj.finYearMonth,
    availableMonths,
    rows,
    pinnedBottomRow,
    summaryMetrics: {
      totalBranches: rows.length,
      totalUniqueItems,
      totalQty,
      totalGrossSale,
      totalDiscount,
      totalNetSale,
      totalCogs,
      totalMargin,
    },
  };

  summaryCache.set(cacheKey, result);
  return result;
}

export async function getBranchItemWiseMonthlySaleData(
  branchCode: number,
  filters: BranchMonthlySaleFilters
) {
  const availableMonths = await getAvailableSaleMonths();
  const requestedInt = parseMonthYearToInt(filters.monthYear);
  const selectedMonthObj =
    availableMonths.find((m) => m.finYearMonth === requestedInt) || availableMonths[0];

  if (!selectedMonthObj) {
    return {
      monthYear: null,
      finYearMonth: null,
      availableMonths: [],
      branch: null,
      rows: [],
      pinnedBottomRow: null,
      summaryMetrics: {
        totalRecords: 0,
        totalPages: 1,
        hasMore: false,
        totalQty: 0,
        totalGrossSale: 0,
        totalDiscount: 0,
        totalNetSale: 0,
        totalCogs: 0,
        totalMargin: 0,
      },
    };
  }

  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(2000, Math.max(1, Number(filters.limit) || 100));
  const offset = (page - 1) * limit;

  const source = await resolveSaleSourceForMonth(selectedMonthObj.finYearMonth);
  const whereSql = buildSaleWhereSql(
    selectedMonthObj.finYearMonth,
    filters,
    branchCode,
    source
  );

  const [branchInfo, totalsRow, pagedRows] = await Promise.all([
    prisma.branchMaster.findUnique({
      where: { branchCode },
      select: {
        branchCode: true,
        branchName: true,
        shortName: true,
        state: true,
        city: true,
        storeGrade: true,
      },
    }),
    prisma.$queryRaw<
      Array<{
        totalRecords: number;
        totalQty: number;
        totalGrossSale: number;
        totalDiscount: number;
        totalNetSale: number;
        totalCogs: number;
        totalMargin: number;
      }>
    >(Prisma.sql`
      SELECT
        COUNT(DISTINCT a.item_code) AS totalRecords,
        SUM(a.sale_qty) AS totalQty,
        SUM(a.gross_sale_value) AS totalGrossSale,
        SUM(a.discount_value) AS totalDiscount,
        SUM(a.net_sale_value) AS totalNetSale,
        SUM(a.cogs_value) AS totalCogs,
        SUM(a.margin_value_incl_coupon) AS totalMargin
      FROM ${Prisma.raw(source)} a WITH (NOLOCK)
      LEFT JOIN branch_master b WITH (NOLOCK) ON a.store_code = b.branch_code
      LEFT JOIN items i WITH (NOLOCK) ON a.item_code = i.item_code
      WHERE ${whereSql}
    `),
    prisma.$queryRaw<
      Array<{
        userCode: string;
        itemName: string | null;
        itemDesc: string | null;
        department: string | null;
        category: string | null;
        subCategory: string | null;
        brand: string | null;
        size: string | null;
        packing: string | null;
        supplierName: string | null;
        itemType: string | null;
        activeInactive: string | null;
        saleQty: number;
        grossSaleValue: number;
        discountValue: number;
        netSaleInclCoupon: number;
        cogsValue: number;
        marginValueInclCoupon: number;
      }>
    >(Prisma.sql`
      SELECT
        a.item_code AS userCode,
        MAX(COALESCE(i.item_name, '')) AS itemName,
        MAX(COALESCE(i.item_desc, '')) AS itemDesc,
        MAX(COALESCE(i.department, '')) AS department,
        MAX(COALESCE(i.category, '')) AS category,
        MAX(COALESCE(i.sub_category, '')) AS subCategory,
        MAX(COALESCE(i.brand, '')) AS brand,
        MAX(COALESCE(i.size, '')) AS size,
        MAX(COALESCE(i.packing, '')) AS packing,
        MAX(COALESCE(i.supplier_name, '')) AS supplierName,
        MAX(COALESCE(i.exp_imp_sur, '')) AS itemType,
        MAX(COALESCE(i.active_inactive, '')) AS activeInactive,
        SUM(a.sale_qty) AS saleQty,
        SUM(a.gross_sale_value) AS grossSaleValue,
        SUM(a.discount_value) AS discountValue,
        SUM(a.net_sale_value) AS netSaleInclCoupon,
        SUM(a.cogs_value) AS cogsValue,
        SUM(a.margin_value_incl_coupon) AS marginValueInclCoupon
      FROM ${Prisma.raw(source)} a WITH (NOLOCK)
      LEFT JOIN branch_master b WITH (NOLOCK) ON a.store_code = b.branch_code
      LEFT JOIN items i WITH (NOLOCK) ON a.item_code = i.item_code
      WHERE ${whereSql}
      GROUP BY a.item_code
      ORDER BY SUM(a.net_sale_value) DESC
      OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY
    `),
  ]);

  const tot = totalsRow[0] || {
    totalRecords: 0,
    totalQty: 0,
    totalGrossSale: 0,
    totalDiscount: 0,
    totalNetSale: 0,
    totalCogs: 0,
    totalMargin: 0,
  };
  const totalRecords = Number(tot.totalRecords || 0);
  const totalPages = Math.max(1, Math.ceil(totalRecords / limit));
  const totalQty = Number(tot.totalQty || 0);
  const totalGrossSale = Number(tot.totalGrossSale || 0);
  const totalDiscount = Number(tot.totalDiscount || 0);
  const totalNetSale = Number(tot.totalNetSale || 0);
  const totalCogs = Number(tot.totalCogs || 0);
  const totalMargin = Number(tot.totalMargin || 0);

  const rows = pagedRows.map((r, idx) => {
    const netSaleInclCoupon = Number(r.netSaleInclCoupon || 0);
    const marginValueInclCoupon = Number(r.marginValueInclCoupon || 0);
    return {
      sno: offset + idx + 1,
      userCode: r.userCode,
      itemName: r.itemName || "",
      itemDesc: r.itemDesc || "",
      department: r.department || "",
      category: r.category || "",
      subCategory: r.subCategory || "",
      brand: r.brand || "",
      size: r.size || "",
      packing: r.packing || "",
      supplierName: r.supplierName || "",
      itemType: r.itemType || "",
      activeInactive: r.activeInactive || "",
      saleQty: Number(r.saleQty || 0),
      grossSaleValue: Number(r.grossSaleValue || 0),
      discountValue: Number(r.discountValue || 0),
      netSaleInclCoupon,
      cogsValue: Number(r.cogsValue || 0),
      marginValueInclCoupon,
      marginPercent:
        netSaleInclCoupon > 0 ? (marginValueInclCoupon / netSaleInclCoupon) * 100 : 0,
    };
  });

  const pinnedBottomRow =
    rows.length > 0
      ? {
          sno: null,
          userCode: `TOTAL (${totalRecords} ITEMS)`,
          itemName: "",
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
          saleQty: totalQty,
          grossSaleValue: totalGrossSale,
          discountValue: totalDiscount,
          netSaleInclCoupon: totalNetSale,
          cogsValue: totalCogs,
          marginValueInclCoupon: totalMargin,
          marginPercent: totalNetSale > 0 ? (totalMargin / totalNetSale) * 100 : 0,
        }
      : null;

  return {
    monthYear: selectedMonthObj.monthYear,
    finYearMonth: selectedMonthObj.finYearMonth,
    availableMonths,
    branch: branchInfo || {
      branchCode,
      branchName: `Branch ${branchCode}`,
      shortName: "",
      state: "",
      city: "",
      storeGrade: "",
    },
    rows,
    pinnedBottomRow,
    summaryMetrics: {
      totalRecords,
      totalPages,
      hasMore: page < totalPages,
      totalQty,
      totalGrossSale,
      totalDiscount,
      totalNetSale,
      totalCogs,
      totalMargin,
    },
  };
}

export async function exportBranchMonthlySaleExcelStream(
  res: Response,
  filters: BranchMonthlySaleFilters & { branchCode?: number }
) {
  const isItemLevel = Boolean(filters.branchCode);
  const data: any = isItemLevel
    ? await getBranchItemWiseMonthlySaleData(filters.branchCode!, {
        ...filters,
        page: 1,
        limit: 50000,
      })
    : await getBranchWiseMonthlySaleData(filters);

  const fileSlug = isItemLevel
    ? `branch-${filters.branchCode}-monthly-sale-${data.monthYear || "report"}`
    : `branch-wise-monthly-sale-${data.monthYear || "report"}`;

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader("Content-Disposition", `attachment; filename="${fileSlug}.xlsx"`);

  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: res,
    useStyles: true,
    useSharedStrings: false,
  });

  const worksheet = workbook.addWorksheet(
    isItemLevel ? "Branch Item Monthly Sale" : "Branch Monthly Sale"
  );

  const cols = isItemLevel
    ? [
        { header: "SNO.", key: "sno", width: 8 },
        { header: "Item Code", key: "userCode", width: 16 },
        { header: "Item Name", key: "itemName", width: 32 },
        { header: "Department", key: "department", width: 18 },
        { header: "Category", key: "category", width: 18 },
        { header: "Sub Category", key: "subCategory", width: 20 },
        { header: "Brand", key: "brand", width: 16 },
        { header: "Sourcing", key: "itemType", width: 12 },
        { header: "Status", key: "activeInactive", width: 12 },
        { header: "Sale Qty", key: "saleQty", width: 14 },
        { header: "Gross Sale", key: "grossSaleValue", width: 16 },
        { header: "Discount", key: "discountValue", width: 14 },
        { header: "Net Sale", key: "netSaleInclCoupon", width: 16 },
        { header: "COGS", key: "cogsValue", width: 16 },
        { header: "Margin", key: "marginValueInclCoupon", width: 16 },
        { header: "Margin %", key: "marginPercent", width: 12 },
      ]
    : [
        { header: "SNO.", key: "sno", width: 8 },
        { header: "Branch Code", key: "branchCode", width: 14 },
        { header: "Branch Name", key: "branchName", width: 32 },
        { header: "State", key: "state", width: 16 },
        { header: "City", key: "city", width: 16 },
        { header: "Grade", key: "storeGrade", width: 10 },
        { header: "Unique Items", key: "uniqueItems", width: 14 },
        { header: "Sale Qty", key: "saleQty", width: 14 },
        { header: "Gross Sale", key: "grossSaleValue", width: 16 },
        { header: "Discount", key: "discountValue", width: 14 },
        { header: "Net Sale", key: "netSaleInclCoupon", width: 16 },
        { header: "COGS", key: "cogsValue", width: 16 },
        { header: "Margin", key: "marginValueInclCoupon", width: 16 },
        { header: "Margin %", key: "marginPercent", width: 12 },
      ];

  worksheet.columns = cols.map((c) => ({ key: c.key, width: c.width }));

  const activeFiltersText = formatActiveFiltersSummary([
    { label: "Month", value: data.monthYear },
    { label: "Branch", value: isItemLevel ? data.branch?.branchName : filters.branches },
    { label: "State", value: filters.states },
    { label: "City", value: filters.cities },
    { label: "Department", value: filters.departments },
    { label: "Category", value: filters.categories },
    { label: "Subcategory", value: filters.subcategories },
    { label: "Status", value: filters.status },
    { label: "Sourcing", value: filters.sourcing },
    { label: "Item Code", value: filters.itemCode },
  ]);

  if (activeFiltersText) {
    addActiveFiltersRow(worksheet, activeFiltersText, cols.length, {
      streaming: true,
    });
  }

  const headerRow = worksheet.addRow(cols.map((c) => c.header));
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1F4E78" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  headerRow.commit();

  for (const r of data.rows || []) {
    worksheet.addRow(cols.map((c) => r[c.key] ?? "")).commit();
  }

  if (data.pinnedBottomRow) {
    const totalRow = worksheet.addRow(
      cols.map((c) => data.pinnedBottomRow[c.key] ?? "")
    );
    totalRow.eachCell((cell) => {
      cell.font = { name: "Arial", size: 10, bold: true };
    });
    totalRow.commit();
  }

  await workbook.commit();
  res.end();
}
