import { Response } from "express";
import ExcelJS from "exceljs";
import { formatActiveFiltersSummary } from "../../../../utils/excelActiveFilters";
import { getDayWiseStoreSaleReport } from "../day-wise-store-sale.service";

// Helper for title parsing inside backend exports
const getYearMonthNameHelper = (monthYearStr: string) => {
  const [year, month] = monthYearStr.split("-");
  const d = new Date(parseInt(year), parseInt(month) - 1, 1);
  const allMonths = [
    "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
    "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"
  ];
  return `${allMonths[d.getMonth()]}-${year}`;
};

const getPrevYearMonthNameHelper = (monthYearStr: string) => {
  const [year, month] = monthYearStr.split("-");
  const prevYear = parseInt(year) - 1;
  const d = new Date(prevYear, parseInt(month) - 1, 1);
  const allMonths = [
    "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
    "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"
  ];
  return `${allMonths[d.getMonth()]}-${prevYear}`;
};

function getExcelColumnLetter(colIndex: number): string {
  let letter = "";
  while (colIndex > 0) {
    const temp = (colIndex - 1) % 26;
    letter = String.fromCharCode(temp + 65) + letter;
    colIndex = Math.floor((colIndex - temp - 1) / 26);
  }
  return letter;
}

export const exportDayWiseStoreSaleExcel = async (
  res: Response,
  query: any,
) => {
  const result: any = await getDayWiseStoreSaleReport(query);
  if (!result.success || !result.days || !result.data) {
    throw new Error(
      result.message || "Failed to fetch Day Wise Store Sale report data.",
    );
  }

  const { data: rowData, days, monthYear: selectedMonth } = result;

  const monthYearName = selectedMonth ? getYearMonthNameHelper(selectedMonth) : "DAY WISE STORE SALE";

  res.setHeader(
    "Content-Disposition",
    `attachment; filename="day-wise-store-sale-${selectedMonth || "report"}-${Date.now()}.xlsx"`,
  );
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("DAY WISE STORE SALE");

  worksheet.views = [{ showGridLines: true }];

  // Column definitions & widths
  const columnDefs = [
    { key: "A", width: 9 }, // S.No.
    { key: "B", width: 38 }, // STORES
    { key: "C", width: 16 }, // REGION
    { key: "D", width: 25 }, // PREV YEAR TOTAL SALE
    { key: "E", width: 24 }, // CURRENT TARGET
    { key: "F", width: 25 }, // CURRENT TOTAL SALE
    { key: "G", width: 20 }, // ACHIEVE (%)
  ];

  // Add a width for each day
  days.forEach((day: any, idx: number) => {
    const letter = getExcelColumnLetter(8 + idx);
    columnDefs.push({ key: letter, width: 14 });
  });

  worksheet.columns = columnDefs;

  // Colors
  const navyBlueFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1F4E78" },
  };

  const headerBlueFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFBDD7EE" },
  };
  const headerPeachFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF8CBAD" },
  };

  const cellGrayFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF2F2F2" },
  };
  const cellBlueFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFDDEBF7" },
  };
  const cellPeachFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFCE4D6" },
  };
  const cellGreenFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE2EFDA" },
  };
  const cellYellowFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFFF2CC" },
  };

  const totalRowGreenFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFC6E0B4" },
  };

  const weekendTotalGreenFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFA9D08E" },
  };

  const thinBorder = {
    top: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
    left: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
    bottom: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
    right: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
  };

  const doubleBottomBorder = {
    top: { style: "thin" as const, color: { argb: "FF000000" } },
    left: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
    bottom: { style: "double" as const, color: { argb: "FF000000" } },
    right: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
  };

  // Row 1: Title Banner
  worksheet.mergeCells(`A1:${getExcelColumnLetter(columnDefs.length)}1`);
  const titleRow = worksheet.getRow(1);
  titleRow.height = 42;
  const titleCell = titleRow.getCell(1);
  const activeFiltersText = formatActiveFiltersSummary([
    { label: "Month", value: selectedMonth },
    { label: "Region", value: query?.region },
    { label: "Store", value: query?.storeName || query?.branchCode },
    { label: "Search", value: query?.search },
  ]);
  titleCell.value = `TARGET VS ACHIEVEMENT (${monthYearName})  —  ${activeFiltersText}`;
  titleCell.font = { name: "Calibri", size: 16, bold: true, color: { argb: "FFFFFF00" } }; // Yellow text
  titleCell.fill = navyBlueFill;
  titleCell.alignment = { vertical: "middle", horizontal: "center" };

  // Row 2: Weekday Groups
  const row2 = worksheet.getRow(2);
  row2.height = 26;
  // A2 to G2 are empty but styled
  for (let c = 1; c <= 7; c++) {
    const cell = row2.getCell(c);
    cell.fill = headerBlueFill;
    cell.border = thinBorder;
  }
  days.forEach((day: any, idx: number) => {
    const colIdx = 8 + idx;
    const cell = row2.getCell(colIdx);
    cell.value = day.dayName.toUpperCase();
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF1F4E78" } };
    cell.fill = day.isWeekend ? headerPeachFill : headerBlueFill;
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = thinBorder;
  });

  // Row 3: Sub headers
  const row3 = worksheet.getRow(3);
  row3.height = 32;
  const subHeaders = [
    "S.No.",
    "STORES",
    "REGION",
    `${selectedMonth ? getPrevYearMonthNameHelper(selectedMonth) : "PREV YEAR"} TOTAL SALE`,
    `${selectedMonth ? getYearMonthNameHelper(selectedMonth) : "CURRENT"} TARGET`,
    `${selectedMonth ? getYearMonthNameHelper(selectedMonth) : "CURRENT"} TOTAL SALE`,
    `ACHIEVE (%) ${selectedMonth ? getYearMonthNameHelper(selectedMonth) : ""}`
  ];
  subHeaders.forEach((label, idx) => {
    const cell = row3.getCell(idx + 1);
    cell.value = label;
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF1F4E78" } };
    cell.fill = headerBlueFill;
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = thinBorder;
  });

  days.forEach((day: any, idx: number) => {
    const colIdx = 8 + idx;
    const cell = row3.getCell(colIdx);
    // Format date like 1-Jul
    const dateObj = new Date(day.dateStr);
    const dayNum = dateObj.getDate();
    const monthsShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthShort = monthsShort[dateObj.getMonth()];
    
    cell.value = `${dayNum}-${monthShort}`;
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF1F4E78" } };
    cell.fill = day.isWeekend ? headerPeachFill : headerBlueFill;
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = thinBorder;
  });

  // Add Data Rows (Row 4 onwards)
  let currentRowIdx = 4;
  rowData.forEach((store: any, sIdx: number) => {
    const row = worksheet.getRow(currentRowIdx);
    row.height = 24;

    // S.No.
    const cellA = row.getCell(1);
    cellA.value = sIdx + 1;
    cellA.fill = cellGrayFill;
    cellA.font = { name: "Calibri", size: 11, bold: true };
    cellA.alignment = { vertical: "middle", horizontal: "center" };
    cellA.border = thinBorder;

    // Store Name
    const cellB = row.getCell(2);
    cellB.value = store.storeName;
    cellB.font = { name: "Calibri", size: 11, bold: true };
    cellB.alignment = { vertical: "middle", horizontal: "left" };
    cellB.border = thinBorder;

    // Region
    const cellC = row.getCell(3);
    cellC.value = store.region || "";
    cellC.font = { name: "Calibri", size: 11, bold: true };
    cellC.alignment = { vertical: "middle", horizontal: "left" };
    cellC.border = thinBorder;

    // Prev Year Sale
    const cellD = row.getCell(4);
    cellD.value = store.prevYearSale || 0;
    cellD.numFmt = "#,##0";
    cellD.fill = cellBlueFill;
    cellD.font = { name: "Calibri", size: 11, bold: true };
    cellD.alignment = { vertical: "middle", horizontal: "right" };
    cellD.border = thinBorder;

    // Target
    const cellE = row.getCell(5);
    cellE.value = store.target || 0;
    cellE.numFmt = "#,##0";
    cellE.fill = cellPeachFill;
    cellE.font = { name: "Calibri", size: 11, bold: true };
    cellE.alignment = { vertical: "middle", horizontal: "right" };
    cellE.border = thinBorder;

    // Total Sale
    const cellF = row.getCell(6);
    cellF.value = store.totalSale || 0;
    cellF.numFmt = "#,##0";
    cellF.fill = cellGreenFill;
    cellF.font = { name: "Calibri", size: 11, bold: true };
    cellF.alignment = { vertical: "middle", horizontal: "right" };
    cellF.border = thinBorder;

    // Achieve % (Formula)
    const cellG = row.getCell(7);
    cellG.value = { formula: `=IF(E${currentRowIdx}>0, F${currentRowIdx}/E${currentRowIdx}, 0)` } as any;
    cellG.numFmt = "0.00%";
    cellG.fill = cellYellowFill;
    cellG.font = { name: "Calibri", size: 11, bold: true };
    cellG.alignment = { vertical: "middle", horizontal: "right" };
    cellG.border = thinBorder;

    // Day Sales
    days.forEach((day: any, dIdx: number) => {
      const colIdx = 8 + dIdx;
      const cell = row.getCell(colIdx);
      cell.value = store.sales?.[day.dateStr] || 0;
      cell.numFmt = "#,##0";
      if (day.isWeekend) {
        cell.fill = cellPeachFill;
        cell.font = { name: "Calibri", size: 11, bold: true };
      } else {
        cell.font = { name: "Calibri", size: 11 };
      }
      cell.alignment = { vertical: "middle", horizontal: "right" };
      cell.border = thinBorder;
    });

    currentRowIdx++;
  });

  const startDataRow = 4;
  const endDataRow = currentRowIdx - 1;

  // Add TOTAL Row
  const totalRowIdx = currentRowIdx;
  const totalRow = worksheet.getRow(totalRowIdx);
  totalRow.height = 26;

  // Empty cells at start of total row
  for (let c = 1; c <= 3; c++) {
    const cell = totalRow.getCell(c);
    if (c === 2) cell.value = "TOTAL";
    cell.font = { name: "Calibri", size: 11, bold: true };
    cell.fill = totalRowGreenFill;
    cell.alignment = { vertical: "middle", horizontal: c === 2 ? "left" : "center" };
    cell.border = thinBorder;
  }

  // Prev Year Sale Total
  const cellDTotal = totalRow.getCell(4);
  cellDTotal.value = { formula: `=SUM(D${startDataRow}:D${endDataRow})` } as any;
  cellDTotal.numFmt = "#,##0";
  cellDTotal.font = { name: "Calibri", size: 11, bold: true };
  cellDTotal.fill = totalRowGreenFill;
  cellDTotal.alignment = { vertical: "middle", horizontal: "right" };
  cellDTotal.border = thinBorder;

  // Target Total
  const cellETotal = totalRow.getCell(5);
  cellETotal.value = { formula: `=SUM(E${startDataRow}:E${endDataRow})` } as any;
  cellETotal.numFmt = "#,##0";
  cellETotal.font = { name: "Calibri", size: 11, bold: true };
  cellETotal.fill = totalRowGreenFill;
  cellETotal.alignment = { vertical: "middle", horizontal: "right" };
  cellETotal.border = thinBorder;

  // Total Sale Total
  const cellFTotal = totalRow.getCell(6);
  cellFTotal.value = { formula: `=SUM(F${startDataRow}:F${endDataRow})` } as any;
  cellFTotal.numFmt = "#,##0";
  cellFTotal.font = { name: "Calibri", size: 11, bold: true };
  cellFTotal.fill = totalRowGreenFill;
  cellFTotal.alignment = { vertical: "middle", horizontal: "right" };
  cellFTotal.border = thinBorder;

  // Achieve % Total
  const cellGTotal = totalRow.getCell(7);
  cellGTotal.value = { formula: `=IF(E${totalRowIdx}>0, F${totalRowIdx}/E${totalRowIdx}, 0)` } as any;
  cellGTotal.numFmt = "0.00%";
  cellGTotal.font = { name: "Calibri", size: 11, bold: true };
  cellGTotal.fill = totalRowGreenFill;
  cellGTotal.alignment = { vertical: "middle", horizontal: "right" };
  cellGTotal.border = thinBorder;

  // Daily Totals
  days.forEach((day: any, dIdx: number) => {
    const colIdx = 8 + dIdx;
    const colLetter = getExcelColumnLetter(colIdx);
    const cell = totalRow.getCell(colIdx);
    cell.value = { formula: `=SUM(${colLetter}${startDataRow}:${colLetter}${endDataRow})` } as any;
    cell.numFmt = "#,##0";
    cell.font = { name: "Calibri", size: 11, bold: true };
    cell.fill = totalRowGreenFill;
    cell.alignment = { vertical: "middle", horizontal: "right" };
    cell.border = thinBorder;
  });

  currentRowIdx++;

  // Add GRAND TOTAL / WEEKEND TOTALS Row
  const grandTotalRowIdx = currentRowIdx;
  const grandRow = worksheet.getRow(grandTotalRowIdx);
  grandRow.height = 26;

  // A to D are empty/white
  for (let c = 1; c <= 4; c++) {
    const cell = grandRow.getCell(c);
    cell.border = { bottom: { style: "thin" as const, color: { argb: "FFD1D5DB" } } };
  }

  // GRAND TOTAL label (Column E)
  const grandLabelCell = grandRow.getCell(5);
  grandLabelCell.value = "GRAND TOTAL";
  grandLabelCell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF1F4E78" } };
  grandLabelCell.fill = headerBlueFill;
  grandLabelCell.alignment = { vertical: "middle", horizontal: "center" };
  grandLabelCell.border = doubleBottomBorder;

  // GRAND TOTAL value (Column F)
  const grandValCell = grandRow.getCell(6);
  grandValCell.value = { formula: `=F${totalRowIdx}` } as any;
  grandValCell.numFmt = "#,##0";
  grandValCell.font = { name: "Calibri", size: 11, bold: true };
  grandValCell.fill = headerBlueFill;
  grandValCell.alignment = { vertical: "middle", horizontal: "right" };
  grandValCell.border = doubleBottomBorder;

  // Column G empty/white
  const cellGGrand = grandRow.getCell(7);
  cellGGrand.border = { bottom: { style: "thin" as const, color: { argb: "FFD1D5DB" } } };

  // Weekend Totals for Saturday & Sunday pairs
  days.forEach((day: any, dIdx: number) => {
    const colIdx = 8 + dIdx;
    const cell = grandRow.getCell(colIdx);

    if (day.dayName.toUpperCase() === "SAT" && dIdx + 1 < days.length) {
      const nextDay = days[dIdx + 1];
      if (nextDay.dayName.toUpperCase() === "SUN") {
        const satColLetter = getExcelColumnLetter(colIdx);
        const sunColLetter = getExcelColumnLetter(colIdx + 1);

        // Saturday cell gets label
        cell.value = "WEEKEND TOTAL";
        cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF1F4E78" } };
        cell.fill = weekendTotalGreenFill;
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.border = doubleBottomBorder;

        // Sunday cell gets formula (=SAT_total + SUN_total)
        const sunCell = grandRow.getCell(colIdx + 1);
        sunCell.value = { formula: `=${satColLetter}${totalRowIdx}+${sunColLetter}${totalRowIdx}` } as any;
        sunCell.numFmt = "#,##0";
        sunCell.font = { name: "Calibri", size: 11, bold: true };
        sunCell.fill = weekendTotalGreenFill;
        sunCell.alignment = { vertical: "middle", horizontal: "right" };
        sunCell.border = doubleBottomBorder;
      }
    } else if (day.dayName.toUpperCase() !== "SUN") {
      // Other weekdays get thin bottom border (look like spreadsheet spacer)
      cell.border = { bottom: { style: "thin" as const, color: { argb: "FFD1D5DB" } } };
    }
  });

  await workbook.xlsx.write(res);
  res.end();
};
