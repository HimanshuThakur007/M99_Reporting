import { Request, Response } from "express";
import ExcelJS from "exceljs";
import { formatActiveFiltersSummary } from "../../../utils/excelActiveFilters";
import { fetchAggSaleMonthReport } from "../services/agg-sale-month.service";
import {
  syncAggSaleMonthToInternalDb,
  getAggSaleMonthDbStatus,
} from "../services/agg-sale-month-sync.service";

export const getAggSaleMonth = async (req: Request, res: Response) => {
  try {
    const {
      startDate,
      endDate,
      finYear,
      finMonthNo,
      storeCode,
      itemCode,
      page,
      limit,
      source,
    } = req.query;

    const result = await fetchAggSaleMonthReport({
      startDate: startDate as string,
      endDate: endDate as string,
      finYear: finYear as string,
      finMonthNo: finMonthNo as string,
      storeCode: storeCode as string,
      itemCode: itemCode as string,
      page: page as string,
      limit: limit as string,
      source: source as any,
    });

    return res.status(200).json(result);
  } catch (error: any) {
    console.error("[AggSaleMonthController] Error fetching report:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch AGG_SALE_MONTH report",
      error: error?.stack,
    });
  }
};

export const syncAggSaleMonthHandler = async (req: Request, res: Response) => {
  try {
    const { finYear, months, finYearMonths, startDate, endDate, branchCode, force } = req.body || {};

    console.log("[AggSaleMonthController] Triggering sync of all store data to internal DB...", req.body);

    const result = await syncAggSaleMonthToInternalDb({
      finYear,
      months,
      finYearMonths,
      startDate,
      endDate,
      branchCode: branchCode ? Number(branchCode) : undefined,
      force: force === true,
    });

    return res.status(200).json(result);
  } catch (error: any) {
    console.error("[AggSaleMonthController] Sync failed:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to sync all store data for AGG_SALE_MONTH",
      error: error?.stack,
    });
  }
};

export const getAggSaleMonthStatusHandler = async (req: Request, res: Response) => {
  try {
    const status = await getAggSaleMonthDbStatus();
    return res.status(200).json({ success: true, status });
  } catch (error: any) {
    console.error("[AggSaleMonthController] Failed to get sync status:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to get database status",
    });
  }
};

export const exportAggSaleMonthExcel = async (req: Request, res: Response) => {
  try {
    const {
      startDate,
      endDate,
      finYear,
      finMonthNo,
      storeCode,
      itemCode,
      limit = "1000",
    } = req.query;

    const result = await fetchAggSaleMonthReport({
      startDate: startDate as string,
      endDate: endDate as string,
      finYear: finYear as string,
      finMonthNo: finMonthNo as string,
      storeCode: storeCode as string,
      itemCode: itemCode as string,
      page: 1,
      limit: limit as string,
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Reporting App";
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet("AGG_SALE_MONTH");

    // Title Block
    worksheet.mergeCells("A1:O1");
    const titleCell = worksheet.getCell("A1");
    titleCell.value = "AGG_SALE_MONTH (Item x Store x Month) - Logic Extract";
    titleCell.font = { name: "Arial", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
    titleCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E3A8A" }, // Dark Blue
    };
    titleCell.alignment = { horizontal: "center", vertical: "middle" };
    worksheet.getRow(1).height = 30;

    // Subtitle / Filters Info
    worksheet.mergeCells("A2:O2");
    const subCell = worksheet.getCell("A2");
    const activeFiltersText = formatActiveFiltersSummary([
      { label: "Period", value: `${result.filterMeta.startDate} to ${result.filterMeta.endDate}` },
      { label: "FY", value: result.filterMeta.finYear },
      { label: "Fin Month", value: finMonthNo as string },
      { label: "Store", value: storeCode as string },
      { label: "Item", value: itemCode as string },
    ]);
    subCell.value = `${activeFiltersText}  |  Total Rows: ${result.pagination.totalRows}`;
    subCell.font = { name: "Arial", size: 10, italic: true };
    subCell.alignment = { horizontal: "center", vertical: "middle" };
    worksheet.getRow(2).height = 20;

    // Header row
    const headers = [
      { header: "FIN_YEAR", key: "FIN_YEAR", width: 12 },
      { header: "FIN_MONTH_NO", key: "FIN_MONTH_NO", width: 14 },
      { header: "FIN_YEAR_MONTH", key: "FIN_YEAR_MONTH", width: 16 },
      { header: "STORE_CODE", key: "STORE_CODE", width: 14 },
      { header: "STORE_NAME", key: "STORE_NAME", width: 26 },
      { header: "ITEM_CODE", key: "ITEM_CODE", width: 18 },
      { header: "SALE_QTY", key: "SALE_QTY", width: 14 },
      { header: "GROSS_SALE_VALUE", key: "GROSS_SALE_VALUE", width: 18 },
      { header: "DISCOUNT_VALUE", key: "DISCOUNT_VALUE", width: 16 },
      { header: "COUPON_VALUE", key: "COUPON_VALUE", width: 16 },
      { header: "NET_SALE_VALUE", key: "NET_SALE_VALUE", width: 18 },
      { header: "GST_VALUE", key: "GST_VALUE", width: 14 },
      { header: "COGS_VALUE", key: "COGS_VALUE", width: 16 },
      { header: "NET_SALE_INCL_COUPON", key: "NET_SALE_INCL_COUPON", width: 22 },
      { header: "MARGIN_VALUE_INCL_COUPON", key: "MARGIN_VALUE_INCL_COUPON", width: 26 },
      { header: "MARGIN_PCT_INCL_COUPON", key: "MARGIN_PCT_INCL_COUPON", width: 24 },
    ];

    const headerRow = worksheet.getRow(4);
    headers.forEach((h, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = h.header;
      cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF2563EB" }, // Primary Blue
      };
      cell.alignment = { horizontal: idx >= 6 ? "right" : "center", vertical: "middle" };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
      worksheet.getColumn(idx + 1).width = h.width;
    });
    headerRow.height = 24;

    // Data Rows
    let currentRowNum = 5;
    result.data.forEach((r) => {
      const row = worksheet.getRow(currentRowNum);
      row.getCell(1).value = r.FIN_YEAR;
      row.getCell(2).value = r.FIN_MONTH_NO;
      row.getCell(3).value = r.FIN_YEAR_MONTH;
      row.getCell(4).value = r.STORE_CODE;
      row.getCell(5).value = r.STORE_NAME || "";
      row.getCell(6).value = r.ITEM_CODE;
      row.getCell(7).value = r.SALE_QTY;
      row.getCell(8).value = r.GROSS_SALE_VALUE;
      row.getCell(9).value = r.DISCOUNT_VALUE;
      row.getCell(10).value = r.COUPON_VALUE;
      row.getCell(11).value = r.NET_SALE_VALUE;
      row.getCell(12).value = r.GST_VALUE;
      row.getCell(13).value = r.COGS_VALUE;
      row.getCell(14).value = r.NET_SALE_INCL_COUPON;
      row.getCell(15).value = r.MARGIN_VALUE_INCL_COUPON;
      row.getCell(16).value = r.MARGIN_PCT_INCL_COUPON != null ? `${r.MARGIN_PCT_INCL_COUPON}%` : "-";

      for (let c = 1; c <= 16; c++) {
        const cell = row.getCell(c);
        cell.font = { name: "Arial", size: 9 };
        cell.alignment = { horizontal: c >= 7 ? "right" : c === 5 || c === 6 ? "left" : "center" };
        cell.border = {
          top: { style: "thin", color: { argb: "FFE2E8F0" } },
          bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
          left: { style: "thin", color: { argb: "FFE2E8F0" } },
          right: { style: "thin", color: { argb: "FFE2E8F0" } },
        };
      }
      currentRowNum++;
    });

    // Pinned Bottom Totals
    const totalRow = worksheet.getRow(currentRowNum);
    totalRow.getCell(5).value = "TOTAL / OVERALL";
    totalRow.getCell(7).value = result.summary.totalSaleQty;
    totalRow.getCell(8).value = result.summary.totalGrossSaleValue;
    totalRow.getCell(9).value = result.summary.totalDiscountValue;
    totalRow.getCell(10).value = result.summary.totalCouponValue;
    totalRow.getCell(11).value = result.summary.totalNetSaleValue;
    totalRow.getCell(12).value = result.summary.totalGstValue;
    totalRow.getCell(13).value = result.summary.totalCogsValue;
    totalRow.getCell(14).value = result.summary.totalNetSaleInclCoupon;
    totalRow.getCell(15).value = result.summary.totalMarginValueInclCoupon;
    totalRow.getCell(16).value = `${result.summary.overallMarginPctInclCoupon}%`;

    for (let c = 1; c <= 16; c++) {
      const cell = totalRow.getCell(c);
      cell.font = { name: "Arial", size: 9, bold: true };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFEF08A" }, // Light Yellow highlight
      };
      cell.border = {
        top: { style: "medium" },
        bottom: { style: "double" },
      };
      if (c >= 7) cell.alignment = { horizontal: "right" };
    }

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="MONTHLY SALE REPORT WITH QTY & VALUE_${result.filterMeta.startDate}_to_${result.filterMeta.endDate}.xlsx"`
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (error: any) {
    console.error("[AggSaleMonthController] Export Excel error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to export Excel",
    });
  }
};
