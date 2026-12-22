import { Response } from "express";
import ExcelJS from "exceljs";
import prisma from "../../../../database/prisma";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../../utils/excelActiveFilters";
import { exportTargetAchievementExcel } from "./target-achievement";
import { exportMonthlySaleExcel } from "./monthly-sale";
import {
  exportBranchDayDateSaleExcel,
  exportDayWiseStoreSaleExcel,
} from "./day-wise-sale";

export const exportReportExcelStream = async (
  res: Response,
  query: {
    reportType: string;
    reportSubType?: string;
    monthYear?: string;
    branchCode?: number[];
    category?: string[];
    subCategory?: string[];
    department?: string[];
    startDate?: string;
    endDate?: string;
    skuId?: string;
    locationId?: number;
    itemSearch?: string;
  },
) => {
  const {
    reportType,
    reportSubType,
    monthYear,
    branchCode,
    category,
    subCategory,
    department,
    startDate,
    endDate,
    skuId,
    locationId,
    itemSearch,
  } = query;

  if (reportType === "target-achievement") {
    if (query.reportSubType === "day-wise-store-sale") {
      await exportDayWiseStoreSaleExcel(res, query);
    } else {
      await exportTargetAchievementExcel(res, query);
    }
    return;
  }

  if (reportType === "branch-day-date-sale") {
    await exportBranchDayDateSaleExcel(res, query);
    return;
  }

  if (reportType === "monthly-sale") {
    await exportMonthlySaleExcel(res, query);
    return;
  }

  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${reportType}-export.xlsx"`,
  );
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );

  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: res,
    useStyles: true,
    useSharedStrings: true,
  });

  const worksheet = workbook.addWorksheet("Report Data");

  let columns: { header: string; key: string; width: number }[] = [];

  if (reportType === "ledger") {
    columns = [
      { header: "Status Date", key: "statusDate", width: 15 },
      { header: "Loc ID", key: "locationId", width: 10 },
      { header: "Branch Name", key: "branchName", width: 25 },
      { header: "SKU ID", key: "skuId", width: 18 },
      { header: "Item Name", key: "itemName", width: 35 },
      { header: "Category", key: "category", width: 18 },
      { header: "Subcategory", key: "subcategory", width: 18 },
      { header: "Department", key: "department", width: 18 },
      { header: "Opening Stock", key: "openingStock", width: 15 },
      { header: "Opening Stock Value", key: "openingStockValue", width: 20 },
      { header: "Sale Qty", key: "saleQty", width: 15 },
      { header: "Sale Value", key: "saleValue", width: 18 },
      { header: "GIT", key: "git", width: 12 },
      { header: "DO", key: "do", width: 12 },
      { header: "STI", key: "sti", width: 12 },
      { header: "Sale Rate", key: "saleRate", width: 15 },
      { header: "Group Code 11", key: "groupCode11", width: 18 },
      { header: "Site Qtys", key: "siteQtys", width: 15 },
      { header: "DO Transit Qtys", key: "doTransitQtys", width: 18 },
      { header: "GIT Transit Qtys", key: "gitTransitQtys", width: 18 },
      { header: "Sale Qty (7 Days)", key: "saleQty7Days", width: 18 },
      { header: "Sale Val (7 Days)", key: "saleVal7Days", width: 20 },
      { header: "Sale Qty (MTD)", key: "saleQtyMtd", width: 18 },
      { header: "Sale Val (MTD)", key: "saleValMtd", width: 20 },
      { header: "Sale Qty (PD)", key: "saleQtyPd", width: 18 },
      { header: "Sale Val (PD)", key: "saleValPd", width: 20 },
      { header: "Pending PO Qty", key: "pendingPoQty", width: 18 },
      { header: "Bal Non Bin Stock", key: "balNonBinStock", width: 20 },
      { header: "Bal Bin Stock", key: "balBinStock", width: 18 },
      { header: "Last Received Date", key: "lastReceivedDate", width: 20 },
    ];
  } else if (reportType === "branch-master") {
    columns = [
      { header: "Branch Code", key: "branchCode", width: 15 },
      { header: "Branch Name", key: "branchName", width: 28 },
      { header: "Short Name", key: "shortName", width: 16 },
      { header: "City", key: "city", width: 18 },
      { header: "State", key: "state", width: 18 },
      { header: "PIN Code", key: "pinCode", width: 14 },
      { header: "Phone Number", key: "branchPhoneNumber", width: 18 },
      { header: "GST Number", key: "gstNumber", width: 20 },
      { header: "WH Store Code", key: "whStoreCode", width: 16 },
      { header: "Store Grade", key: "storeGrade", width: 15 },
      { header: "User Status", key: "userStatus", width: 15 },
      { header: "Address", key: "address", width: 35 },
    ];
  } else {
    columns = [
      { header: "Loc ID", key: "locationId", width: 10 },
      { header: "Branch Name", key: "branchName", width: 25 },
      { header: "City", key: "city", width: 18 },
      { header: "State", key: "state", width: 18 },
      { header: "SKU ID", key: "skuId", width: 18 },
      { header: "Item Name", key: "itemName", width: 35 },
      { header: "Category", key: "category", width: 18 },
      { header: "Subcategory", key: "subcategory", width: 18 },
      { header: "Department", key: "department", width: 18 },
      { header: "Total Opening Stock", key: "totalOpeningStock", width: 20 },
      {
        header: "Total Opening Stock Value",
        key: "totalOpeningStockValue",
        width: 25,
      },
      { header: "Total Sale Qty", key: "totalSaleQty", width: 18 },
      { header: "Total Sale Value", key: "totalSaleValue", width: 20 },
      { header: "GIT", key: "git", width: 12 },
      { header: "DO", key: "do", width: 12 },
      { header: "STI", key: "sti", width: 12 },
    ];
  }

  worksheet.columns = columns.map(({ key, width }) => ({ key, width }));

  const filterSummary = formatActiveFiltersSummary([
    {
      label: "Date Range",
      value:
        startDate || endDate
          ? `${startDate || "Start"} to ${endDate || "End"}`
          : "",
    },
    { label: "Month", value: monthYear },
    { label: "Branches", value: branchCode?.map(String) },
    { label: "Location ID", value: locationId },
    { label: "Departments", value: department },
    { label: "Categories", value: category },
    { label: "Subcategories", value: subCategory },
    { label: "SKU", value: skuId },
    { label: "Search", value: itemSearch },
  ]);
  addActiveFiltersRow(worksheet, filterSummary, columns.length, { streaming: true });

  const headerRow = worksheet.addRow(columns.map((c) => c.header));
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF2563EB" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  headerRow.commit();

  const srWhereClauses: string[] = [
    "sr.location_id IS NOT NULL AND sr.location_id > 0",
  ];
  const srQueryParams: any[] = [];

  if (branchCode && branchCode.length > 0) {
    srWhereClauses.push(
      `sr.location_id IN (${branchCode.map(() => "?").join(",")})`,
    );
    srQueryParams.push(...branchCode);
  }
  if (locationId) {
    srWhereClauses.push("sr.location_id = ?");
    srQueryParams.push(Number(locationId));
  }
  if (skuId) {
    srWhereClauses.push("sr.sku_id LIKE ?");
    srQueryParams.push(`%${skuId.trim()}%`);
  }
  if (startDate) {
    srWhereClauses.push("sr.status_date >= ?");
    srQueryParams.push(new Date(startDate));
  }
  if (endDate) {
    srWhereClauses.push("sr.status_date <= ?");
    srQueryParams.push(new Date(endDate));
  }

  const itemWhereClauses: string[] = [];
  const itemQueryParams: any[] = [];

  if (category && category.length > 0) {
    itemWhereClauses.push(
      `it.category IN (${category.map(() => "?").join(",")})`,
    );
    itemQueryParams.push(...category);
  }
  if (subCategory && subCategory.length > 0) {
    itemWhereClauses.push(
      `it.sub_category IN (${subCategory.map(() => "?").join(",")})`,
    );
    itemQueryParams.push(...subCategory);
  }
  if (department && department.length > 0) {
    itemWhereClauses.push(
      `it.department IN (${department.map(() => "?").join(",")})`,
    );
    itemQueryParams.push(...department);
  }
  if (itemSearch) {
    const searchVal = itemSearch.trim();
    itemWhereClauses.push(
      "(it.item_code = ? OR it.item_name LIKE ? OR it.category LIKE ? OR it.department LIKE ?)",
    );
    itemQueryParams.push(
      searchVal,
      `%${searchVal}%`,
      `%${searchVal}%`,
      `%${searchVal}%`,
    );
  }

  const combinedParams = [...srQueryParams, ...itemQueryParams];

  let sqlQuery = "";

  if (reportType === "ledger") {
    sqlQuery = `
      SELECT 
        sr.status_date as statusDate,
        sr.location_id as locationId,
        bm.branch_name as branchName,
        sr.sku_id as skuId,
        it.item_name as itemName,
        it.category as category,
        it.sub_category as subcategory,
        it.department as department,
        sr.opening_stock as openingStock,
        sr.opening_stock_value as openingStockValue,
        sr.sale_qty as saleQty,
        sr.sale_value as saleValue,
        sr.git as git,
        sr.do as do,
        sr.sti as sti,
        sr.sale_rate as saleRate,
        sr.group_code11 as groupCode11,
        sr.site_qtys as siteQtys,
        sr.do_transit_qtys as doTransitQtys,
        sr.git_transit_qtys as gitTransitQtys,
        sr.sale_qty_7days as saleQty7Days,
        sr.sale_val_7days as saleVal7Days,
        sr.sale_qty_mtd as saleQtyMtd,
        sr.sale_val_mtd as saleValMtd,
        sr.sale_qty_pd as saleQtyPd,
        sr.sale_val_pd as saleValPd,
        sr.pending_po_qty as pendingPoQty,
        sr.bal_non_bin_stock as balNonBinStock,
        sr.bal_bin_stock as balBinStock,
        sr.last_received_date as lastReceivedDate
      FROM stock_reports sr
      LEFT JOIN items it ON sr.sku_id = it.item_code
      LEFT JOIN branch_master bm ON sr.location_id = bm.branch_code
      WHERE ${[...srWhereClauses, ...itemWhereClauses].join(" AND ")}
      ORDER BY sr.status_date DESC
    `;
  } else if (reportType === "branch-master") {
    sqlQuery = `
      SELECT 
        branch_code as branchCode,
        branch_name as branchName,
        short_name as shortName,
        city,
        state,
        pin_code as pinCode,
        branch_phone_number as branchPhoneNumber,
        gst_number as gstNumber,
        wh_store_code as whStoreCode,
        store_grade as storeGrade,
        user_status as userStatus,
        address
      FROM branch_master
      ORDER BY branch_code ASC
    `;
  } else if (reportType === "branch-item-summary") {
    sqlQuery = `
      SELECT 
        sr.location_id as locationId,
        bm.branch_name as branchName,
        bm.city as city,
        bm.state as state,
        sr.sku_id as skuId,
        it.item_name as itemName,
        it.category as category,
        it.sub_category as subcategory,
        it.department as department,
        SUM(sr.opening_stock) as totalOpeningStock,
        SUM(sr.opening_stock_value) as totalOpeningStockValue,
        SUM(sr.sale_qty) as totalSaleQty,
        SUM(sr.sale_value) as totalSaleValue,
        SUM(sr.git) as git,
        SUM(sr.do) as do,
        SUM(sr.sti) as sti
      FROM stock_reports sr
      INNER JOIN items it ON sr.sku_id = it.item_code
      LEFT JOIN branch_master bm ON sr.location_id = bm.branch_code
      WHERE ${[...srWhereClauses, ...itemWhereClauses].join(" AND ")}
      GROUP BY sr.location_id, bm.branch_name, bm.city, bm.state, sr.sku_id, it.item_name, it.category, it.sub_category, it.department
      ORDER BY sr.location_id ASC, sr.sku_id ASC
    `;
  }

  let offset = 0;
  const chunkSize = 50000;
  let hasMore = true;

  while (hasMore) {
    const chunkQuery = `${sqlQuery} OFFSET ${offset} ROWS FETCH NEXT ${chunkSize} ROWS ONLY`;
    const chunk = await prisma.$queryRawUnsafe<any[]>(
      chunkQuery,
      ...combinedParams,
    );

    if (chunk.length === 0) {
      hasMore = false;
    } else {
      for (const row of chunk) {
        if (reportType === "ledger") {
          worksheet
            .addRow({
              statusDate: row.statusDate
                ? new Date(row.statusDate).toLocaleDateString()
                : "-",
              locationId: row.locationId || 0,
              branchName: row.branchName || "-",
              skuId: row.skuId || "-",
              itemName: row.itemName || "-",
              category: row.category || "-",
              subcategory: row.subcategory || "-",
              department: row.department || "-",
              openingStock: Number(row.openingStock || 0),
              openingStockValue: Number(row.openingStockValue || 0),
              saleQty: Number(row.saleQty || 0),
              saleValue: Number(row.saleValue || 0),
              git: Number(row.git || 0),
              do: Number(row.do || 0),
              sti: Number(row.sti || 0),
              saleRate: row.saleRate !== null ? Number(row.saleRate) : null,
              groupCode11: row.groupCode11 || "-",
              siteQtys: row.siteQtys !== null ? Number(row.siteQtys) : null,
              doTransitQtys:
                row.doTransitQtys !== null ? Number(row.doTransitQtys) : null,
              gitTransitQtys:
                row.gitTransitQtys !== null ? Number(row.gitTransitQtys) : null,
              saleQty7Days:
                row.saleQty7Days !== null ? Number(row.saleQty7Days) : null,
              saleVal7Days:
                row.saleVal7Days !== null ? Number(row.saleVal7Days) : null,
              saleQtyMtd:
                row.saleQtyMtd !== null ? Number(row.saleQtyMtd) : null,
              saleValMtd:
                row.saleValMtd !== null ? Number(row.saleValMtd) : null,
              saleQtyPd: row.saleQtyPd !== null ? Number(row.saleQtyPd) : null,
              saleValPd: row.saleValPd !== null ? Number(row.saleValPd) : null,
              pendingPoQty:
                row.pendingPoQty !== null ? Number(row.pendingPoQty) : null,
              balNonBinStock:
                row.balNonBinStock !== null ? Number(row.balNonBinStock) : null,
              balBinStock:
                row.balBinStock !== null ? Number(row.balBinStock) : null,
              lastReceivedDate: row.lastReceivedDate
                ? new Date(row.lastReceivedDate).toLocaleDateString()
                : "-",
            })
            .commit();
        } else if (reportType === "branch-master") {
          worksheet
            .addRow({
              branchCode: row.branchCode,
              branchName: row.branchName || "-",
              shortName: row.shortName || "-",
              city: row.city || "-",
              state: row.state || "-",
              pinCode: row.pinCode || "-",
              branchPhoneNumber: row.branchPhoneNumber || "-",
              gstNumber: row.gstNumber || "-",
              whStoreCode: row.whStoreCode || "-",
              storeGrade: row.storeGrade || "-",
              userStatus: row.userStatus || "-",
              address: row.address || "-",
            })
            .commit();
        }
      }
      offset += chunkSize;
      if (chunk.length < chunkSize) {
        hasMore = false;
      }
    }
  }

  await worksheet.commit();
  await workbook.commit();
};
