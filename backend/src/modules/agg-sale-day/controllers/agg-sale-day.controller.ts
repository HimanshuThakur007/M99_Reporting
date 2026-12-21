import { Request, Response } from "express";
import ExcelJS from "exceljs";
import { formatActiveFiltersSummary } from "../../../utils/excelActiveFilters";
import { fetchAggSaleDayReport } from "../services/agg-sale-day.service";
import {
  syncAggSaleDayToInternalDb,
  getAggSaleDayDbStatus,
  cleanupOldAggSaleDay,
} from "../services/agg-sale-day-sync.service";

export const getAggSaleDay = async (req: Request, res: Response) => {
  try {
    const {
      startDate,
      endDate,
      saleDate,
      finYear,
      finMonthNo,
      dayNo,
      weekNo,
      storeCode,
      itemCode,
      page,
      limit,
      source,
    } = req.query;

    const result = await fetchAggSaleDayReport({
      startDate: startDate as string,
      endDate: endDate as string,
      saleDate: saleDate as string,
      finYear: finYear as string,
      finMonthNo: finMonthNo as string,
      dayNo: dayNo as string,
      weekNo: weekNo as string,
      storeCode: storeCode as string,
      itemCode: itemCode as string,
      page: page as string,
      limit: limit as string,
      source: source as any,
    });

    return res.status(200).json(result);
  } catch (error: any) {
    console.error("[AggSaleDayController] Error fetching report:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch AGG_SALE_DAY report",
      error: error?.stack,
    });
  }
};

export const syncAggSaleDayHandler = async (req: Request, res: Response) => {
  try {
    const { finYear, startDate, endDate, branchCode, chunkDays } = req.body || {};

    console.log("[AggSaleDayController] Triggering sync of AGG_SALE_DAY to internal DB...", req.body);

    const result = await syncAggSaleDayToInternalDb({
      finYear,
      startDate,
      endDate,
      branchCode: branchCode ? Number(branchCode) : undefined,
      chunkDays: chunkDays ? Number(chunkDays) : undefined,
    });

    return res.status(200).json(result);
  } catch (error: any) {
    console.error("[AggSaleDayController] Sync failed:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to sync AGG_SALE_DAY data",
      error: error?.stack,
    });
  }
};

export const getAggSaleDayStatusHandler = async (req: Request, res: Response) => {
  try {
    const status = await getAggSaleDayDbStatus();
    return res.status(200).json({ success: true, status });
  } catch (error: any) {
    console.error("[AggSaleDayController] Failed to get sync status:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to get database status",
    });
  }
};

export const cleanupAggSaleDayHandler = async (req: Request, res: Response) => {
  try {
    const { retentionDays = 90 } = req.body || {};
    const result = await cleanupOldAggSaleDay(Number(retentionDays) || 90);
    return res.status(200).json({ success: true, ...result });
  } catch (error: any) {
    console.error("[AggSaleDayController] Failed to cleanup old records:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to purge old AGG_SALE_DAY records",
    });
  }
};

export const exportAggSaleDayExcel = async (req: Request, res: Response) => {
  try {
    const {
      startDate,
      endDate,
      saleDate,
      finYear,
      finMonthNo,
      storeCode,
      itemCode,
      limit = "1000",
    } = req.query;

    const result = await fetchAggSaleDayReport({
      startDate: startDate as string,
      endDate: endDate as string,
      saleDate: saleDate as string,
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

    const worksheet = workbook.addWorksheet("AGG_SALE_DAY");

    // Title Block
    worksheet.mergeCells("A1:R1");
    const titleCell = worksheet.getCell("A1");
    titleCell.value = "AGG_SALE_DAY (Item x Store x Date) - Logic Extract";
    titleCell.font = { name: "Arial", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
    titleCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E3A8A" },
    };
    titleCell.alignment = { horizontal: "center", vertical: "middle" };
    worksheet.getRow(1).height = 30;

    // Subtitle / Filters Info
    worksheet.mergeCells("A2:R2");
    const subCell = worksheet.getCell("A2");
    const activeFiltersText = formatActiveFiltersSummary([
      { label: "Period", value: `${result.filterMeta.startDate} to ${result.filterMeta.endDate}` },
      { label: "Sale Date", value: saleDate as string },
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
      { header: "SALE_DATE", key: "SALE_DATE", width: 14 },
      { header: "DAY_NO", key: "DAY_NO", width: 10 },
      { header: "WEEK_NO", key: "WEEK_NO", width: 10 },
      { header: "FIN_MONTH_NO", key: "FIN_MONTH_NO", width: 14 },
      { header: "FIN_YEAR", key: "FIN_YEAR", width: 12 },
      { header: "FIN_YEAR_MONTH", key: "FIN_YEAR_MONTH", width: 16 },
      { header: "STORE_CODE", key: "STORE_CODE", width: 14 },
      { header: "STORE_NAME", key: "STORE_NAME", width: 26 },
      { header: "ITEM_CODE", key: "ITEM_CODE", width: 20 },
      { header: "SALE_QTY", key: "SALE_QTY", width: 12 },
      { header: "GROSS_SALE_VALUE", key: "GROSS_SALE_VALUE", width: 18 },
      { header: "DISCOUNT_VALUE", key: "DISCOUNT_VALUE", width: 16 },
      { header: "COUPON_VALUE", key: "COUPON_VALUE", width: 16 },
      { header: "NET_SALE_VALUE", key: "NET_SALE_VALUE", width: 16 },
      { header: "GST_VALUE", key: "GST_VALUE", width: 14 },
      { header: "COGS_VALUE", key: "COGS_VALUE", width: 16 },
      { header: "NET_SALE_INCL_COUPON", key: "NET_SALE_INCL_COUPON", width: 22 },
      { header: "MARGIN_VALUE_INCL_COUPON", key: "MARGIN_VALUE_INCL_COUPON", width: 26 },
      { header: "MARGIN_PCT_INCL_COUPON", key: "MARGIN_PCT_INCL_COUPON", width: 24 },
    ];

    const headerRow = worksheet.getRow(4);
    headers.forEach((h, idx) => {
      const col = worksheet.getColumn(idx + 1);
      col.width = h.width;
      const cell = headerRow.getCell(idx + 1);
      cell.value = h.header;
      cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF3B82F6" },
      };
      cell.alignment = { horizontal: "center", vertical: "middle" };
      cell.border = {
        top: { style: "thin", color: { argb: "FFD1D5DB" } },
        bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
        left: { style: "thin", color: { argb: "FFD1D5DB" } },
        right: { style: "thin", color: { argb: "FFD1D5DB" } },
      };
    });
    headerRow.height = 24;

    let currentRowIdx = 5;
    result.data.forEach((row) => {
      const dataRow = worksheet.getRow(currentRowIdx);
      dataRow.getCell(1).value = row.SALE_DATE;
      dataRow.getCell(2).value = row.DAY_NO;
      dataRow.getCell(3).value = row.WEEK_NO;
      dataRow.getCell(4).value = row.FIN_MONTH_NO;
      dataRow.getCell(5).value = row.FIN_YEAR;
      dataRow.getCell(6).value = row.FIN_YEAR_MONTH;
      dataRow.getCell(7).value = row.STORE_CODE;
      dataRow.getCell(8).value = row.STORE_NAME || "";
      dataRow.getCell(9).value = row.ITEM_CODE;
      dataRow.getCell(10).value = row.SALE_QTY;
      dataRow.getCell(11).value = row.GROSS_SALE_VALUE;
      dataRow.getCell(12).value = row.DISCOUNT_VALUE;
      dataRow.getCell(13).value = row.COUPON_VALUE;
      dataRow.getCell(14).value = row.NET_SALE_VALUE;
      dataRow.getCell(15).value = row.GST_VALUE;
      dataRow.getCell(16).value = row.COGS_VALUE;
      dataRow.getCell(17).value = row.NET_SALE_INCL_COUPON;
      dataRow.getCell(18).value = row.MARGIN_VALUE_INCL_COUPON;
      dataRow.getCell(19).value = row.MARGIN_PCT_INCL_COUPON;

      dataRow.alignment = { vertical: "middle" };
      currentRowIdx++;
    });

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=AGG_SALE_DAY_${new Date().toISOString().slice(0, 10)}.xlsx`
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (error: any) {
    console.error("[AggSaleDayController] Error exporting excel:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to export Excel report",
    });
  }
};
