import { Response } from "express";
import ExcelJS from "exceljs";
import prisma from "../../../../database/prisma";
import {
  addActiveFiltersRow,
  formatActiveFiltersSummary,
} from "../../../../utils/excelActiveFilters";

export const exportMonthlySaleExcel = async (res: Response, query: any) => {
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="ITEM WISE MONTH WISE SALE & STOCK.xlsx"',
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

  const worksheet = workbook.addWorksheet("Monthly Sale & Stock");

  const columns = [
    { header: "Department", key: "Department", width: 18 },
    { header: "Category", key: "Category", width: 18 },
    { header: "Sub_category", key: "Sub_category", width: 18 },
    { header: "Origin", key: "Oigin", width: 15 },
    { header: "Branch_Code", key: "Branch_Code", width: 15 },
    { header: "User_Code", key: "User_Code", width: 15 },
    { header: "Item_Det_Code", key: "Item_Det_Code", width: 20 },
    { header: "Fin_Year", key: "Fin_Year", width: 15 },
    { header: "Month_Key", key: "Month_Key", width: 15 },
    { header: "Opening", key: "Opening", width: 15 },
    { header: "SaleQty", key: "SaleQty", width: 15 },
    { header: "SaleVal", key: "SaleVal", width: 18 },
  ];

  worksheet.columns = columns.map(({ key, width }) => ({ key, width }));

  const filterSummary = formatActiveFiltersSummary([
    { label: "Fin Year", value: query?.finYear },
    { label: "Month", value: query?.monthKey },
    { label: "Branch", value: query?.branchCode },
    { label: "Department", value: query?.department },
    { label: "Category", value: query?.category },
    { label: "Subcategory", value: query?.subCategory },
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

  const rows = await prisma.$queryRawUnsafe<any[]>(`
    SELECT
      department as Department,
      category as Category,
      sub_category as Sub_category,
      origin as Oigin,
      branch_code as Branch_Code,
      user_code as User_Code,
      item_det_code as Item_Det_Code,
      fin_year as Fin_Year,
      month_key as Month_Key,
      opening as Opening,
      sale_qty as SaleQty,
      sale_val as SaleVal
    FROM monthly_stock_sales
    ORDER BY id DESC
  `);

  for (const r of rows) {
    const row = worksheet.addRow(r);
    row.commit();
  }

  await workbook.commit();
  res.end();
};
