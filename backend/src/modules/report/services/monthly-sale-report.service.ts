import { Prisma } from "@prisma/client";
import type { Response } from "express";
import ExcelJS from "exceljs";
import prisma from "../../../database/prisma";
import { summaryCache } from "../../../utils/cache";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../utils/excelActiveFilters";
import {
  buildSaleWhereSql,
  getAvailableSaleMonths,
  parseMonthYearToInt,
  resolveSaleSourceForMonth,
  type BranchMonthlySaleFilters,
} from "./branch-monthly-sale.service";

export async function getMonthlySaleQtyValueData(filters: BranchMonthlySaleFilters) {
  const availableMonths = await getAvailableSaleMonths();
  if (availableMonths.length === 0) {
    return {
      monthYear: null,
      finYearMonth: null,
      availableMonths: [],
      page: 1,
      limit: 500,
      totalRecords: 0,
      totalPages: 1,
      hasMore: false,
      rows: [],
      pinnedBottomRow: null,
      summary: {
        totalRecords: 0,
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

  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(2000, Math.max(1, Number(filters.limit) || 500));
  const offset = (page - 1) * limit;

  const cacheKey = `monthly_sale_qty_val:${selectedMonthObj.finYearMonth}:${page}:${limit}:${JSON.stringify(filters)}`;
  const cached = summaryCache.get(cacheKey);
  if (cached) return cached;

  const source = await resolveSaleSourceForMonth(selectedMonthObj.finYearMonth);
  const whereSql = buildSaleWhereSql(
    selectedMonthObj.finYearMonth,
    filters,
    undefined,
    source
  );
  const countExpr =
    source === "agg_sale_day"
      ? Prisma.raw(`COUNT(DISTINCT CONCAT(CAST(a.store_code AS VARCHAR(20)), '|', a.item_code))`)
      : Prisma.raw(`COUNT(*)`);

  const [totalsRows, pagedRows] = await Promise.all([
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
        ${countExpr} AS totalRecords,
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
        branchCode: number;
        branchName: string | null;
        itemCode: string;
        itemName: string | null;
        department: string | null;
        category: string | null;
        subCategory: string | null;
        brand: string | null;
        sourcing: string | null;
        status: string | null;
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
        a.item_code AS itemCode,
        MAX(COALESCE(i.item_name, '')) AS itemName,
        MAX(COALESCE(i.department, '')) AS department,
        MAX(COALESCE(i.category, '')) AS category,
        MAX(COALESCE(i.sub_category, '')) AS subCategory,
        MAX(COALESCE(i.brand, '')) AS brand,
        MAX(COALESCE(i.exp_imp_sur, '')) AS sourcing,
        MAX(COALESCE(i.active_inactive, '')) AS status,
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
      GROUP BY a.store_code, a.item_code
      ORDER BY SUM(a.net_sale_value) DESC
      OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY
    `),
  ]);

  const tot = totalsRows[0] || {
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
      branchCode: Number(r.branchCode),
      branchName: r.branchName || `Branch ${r.branchCode}`,
      itemCode: r.itemCode,
      itemName: r.itemName || "",
      department: r.department || "",
      category: r.category || "",
      subCategory: r.subCategory || "",
      brand: r.brand || "",
      sourcing: r.sourcing || "",
      status: r.status || "",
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
          branchCode: null,
          branchName: `TOTAL (${totalRecords.toLocaleString()} ROWS)`,
          itemCode: "",
          itemName: "",
          department: "",
          category: "",
          subCategory: "",
          brand: "",
          sourcing: "",
          status: "",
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
    page,
    limit,
    totalRecords,
    totalPages,
    hasMore: page < totalPages,
    rows,
    pinnedBottomRow,
    summary: {
      totalRecords,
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

export async function exportMonthlySaleQtyValueExcelStream(
  res: Response,
  filters: BranchMonthlySaleFilters
) {
  const data: any = await getMonthlySaleQtyValueData({
    ...filters,
    page: 1,
    limit: 50000,
  });

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="monthly-sale-qty-value-${data.monthYear || "report"}.xlsx"`
  );

  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: res,
    useStyles: true,
    useSharedStrings: false,
  });
  const worksheet = workbook.addWorksheet("Monthly Sale Qty & Value");

  const cols = [
    { header: "SNO.", key: "sno", width: 8 },
    { header: "Branch Code", key: "branchCode", width: 13 },
    { header: "Branch Name", key: "branchName", width: 28 },
    { header: "Item Code", key: "itemCode", width: 16 },
    { header: "Item Name", key: "itemName", width: 32 },
    { header: "Department", key: "department", width: 18 },
    { header: "Category", key: "category", width: 18 },
    { header: "Sub Category", key: "subCategory", width: 20 },
    { header: "Brand", key: "brand", width: 16 },
    { header: "Sourcing", key: "sourcing", width: 12 },
    { header: "Status", key: "status", width: 12 },
    { header: "Sale Qty", key: "saleQty", width: 13 },
    { header: "Gross Sale", key: "grossSaleValue", width: 16 },
    { header: "Discount", key: "discountValue", width: 14 },
    { header: "Net Sale Value", key: "netSaleInclCoupon", width: 16 },
    { header: "COGS", key: "cogsValue", width: 16 },
    { header: "Margin", key: "marginValueInclCoupon", width: 16 },
    { header: "Margin %", key: "marginPercent", width: 12 },
  ];

  worksheet.columns = cols.map((c) => ({ key: c.key, width: c.width }));

  const activeFiltersText = formatActiveFiltersSummary([
    { label: "Month", value: data.monthYear },
    { label: "Branches", value: filters.branches },
    { label: "States", value: filters.states },
    { label: "Cities", value: filters.cities },
    { label: "Departments", value: filters.departments },
    { label: "Categories", value: filters.categories },
    { label: "Subcategories", value: filters.subcategories },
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
