import { Response } from "express";
import ExcelJS from "exceljs";
import * as fs from "fs";
import * as path from "path";
import { formatActiveFiltersSummary } from "../../../../utils/excelActiveFilters";
import { getTargetAchievementReport } from "../target-achievement.service";

function monthYearToText(my: string) {
  if (!my) return "";
  const [year, month] = my.split("-");
  const months = [
    "JANUARY",
    "FEBRUARY",
    "MARCH",
    "APRIL",
    "MAY",
    "JUNE",
    "JULY",
    "AUGUST",
    "SEPTEMBER",
    "OCTOBER",
    "NOVEMBER",
    "DECEMBER",
  ];
  const idx = parseInt(month, 10) - 1;
  return `${months[idx]}-${year}`;
}

function formatDate(dateStr: string) {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function styleRange(
  worksheet: ExcelJS.Worksheet,
  startCell: string,
  endCell: string,
  style: {
    fill?: ExcelJS.Fill;
    font?: Partial<ExcelJS.Font>;
    border?: Partial<ExcelJS.Borders>;
    alignment?: Partial<ExcelJS.Alignment>;
  },
) {
  const start = worksheet.getCell(startCell);
  const end = worksheet.getCell(endCell);
  const startCol = start.col as unknown as number;
  const startRow = start.row as unknown as number;
  const endCol = end.col as unknown as number;
  const endRow = end.row as unknown as number;

  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      const cell = worksheet.getCell(r, c);
      if (style.fill) cell.fill = style.fill;
      if (style.font)
        cell.font = { ...cell.font, ...style.font } as ExcelJS.Font;
      if (style.border)
        cell.border = { ...cell.border, ...style.border } as ExcelJS.Borders;
      if (style.alignment)
        cell.alignment = {
          ...cell.alignment,
          ...style.alignment,
        } as ExcelJS.Alignment;
    }
  }
}

export const exportTargetAchievementExcel = async (
  res: Response,
  query: any,
) => {
  const result = await getTargetAchievementReport(query);
  if (!result.success || !result.targetConfig) {
    throw new Error(
      result.message || "Failed to fetch target achievement report data.",
    );
  }

  const { targetConfig, summary, data } = result;

  res.setHeader(
    "Content-Disposition",
    `attachment; filename="target-achievement-${targetConfig.monthYear}-${Date.now()}.xlsx"`,
  );
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("DEPT WISE SALE");

  worksheet.views = [{ showGridLines: true }];

  worksheet.columns = [
    { key: "A", width: 8 }, // S.NO.
    { key: "B", width: 25 }, // IMAGE (enlarged for product images)
    { key: "C", width: 30 }, // DEPARTMENT
    { key: "D", width: 25 }, // TARGET CONTRIBUTION %
    { key: "E", width: 18 }, // TARGET
    { key: "F", width: 25 }, // REQUIERD PER DAY AVG
    { key: "G", width: 15 }, // TTL QTY
    { key: "H", width: 18 }, // TTL VALUE
    { key: "I", width: 15 }, // TGT ACH %
    { key: "J", width: 15 }, // MTD AVG
    { key: "K", width: 15 }, // BAL
    { key: "L", width: 20 }, // DEPT PROJECTION
    { key: "M", width: 15 }, // DEPT ACH%
  ];

  // Colors based on spreadsheet screenshot
  const navyBlueFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1F4E78" },
  }; // Row 1 background
  const headerBlueFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF9BC2E6" },
  }; // Headers A-K
  const lightBlueFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFBDD7EE" },
  }; // Row 2 Date & Title
  const steelBlueFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF8EA9DB" },
  }; // PROJECTION header L-M
  const projectionShadingFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFEAEFF7" },
  }; // Data columns L-M
  const greenFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFC6E0B4" },
  }; // TOTAL row, Box 1
  const orangeFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFCE4D6" },
  }; // Box 2

  const thinBorder = {
    top: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
    left: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
    bottom: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
    right: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
  };

  const mediumBorderSide = {
    style: "medium" as const,
    color: { argb: "FF334155" },
  };

  // Load logo file
  const logoPath = path.join(
    __dirname,
    "..",
    "..",
    "..",
    "..",
    "assets",
    "alienware-ac16250-laptop-c-15000ff105-bl.png",
  );
  let logoImageId: number | undefined;
  if (fs.existsSync(logoPath)) {
    logoImageId = workbook.addImage({
      filename: logoPath,
      extension: "png",
    });
  }

  // Row 1: Company Title (A1:M1)
  worksheet.getRow(1).height = 28;
  worksheet.mergeCells("A1:M1");
  const cellA1 = worksheet.getCell("A1");
  cellA1.value = "Market Ninety Nine Pvt. Ltd.";
  cellA1.font = {
    name: "Calibri",
    size: 16,
    bold: true,
    color: { argb: "FFFFFF00" },
  }; // Bold yellow text
  cellA1.alignment = { vertical: "middle", horizontal: "center" };
  styleRange(worksheet, "A1", "M1", { fill: navyBlueFill, border: thinBorder });

  // Row 2: DATE (A2:E2), Subheader Title (F2:K2), PROJECTION (L2:M2)
  worksheet.getRow(2).height = 25;

  worksheet.mergeCells("A2:E2");
  const cellA2 = worksheet.getCell("A2");
  const activeFiltersText = formatActiveFiltersSummary([
    { label: "Date", value: formatDate(targetConfig.date) },
    { label: "Month", value: targetConfig.monthYear },
    { label: "Branches", value: query?.branches || query?.branchCode },
    { label: "Department", value: query?.department || query?.departments },
  ]);
  cellA2.value = `DATE: ${formatDate(targetConfig.date)}  |  ${activeFiltersText}`;
  cellA2.font = {
    name: "Calibri",
    size: 11,
    bold: true,
    color: { argb: "FF1F4E78" },
  }; // Dark blue text
  cellA2.alignment = { vertical: "middle", horizontal: "left" }; // Show date starting from beginning
  styleRange(worksheet, "A2", "E2", {
    fill: lightBlueFill,
    border: thinBorder,
  });

  worksheet.mergeCells("F2:K2");
  const cellF2 = worksheet.getCell("F2");
  cellF2.value = `TARGET VS ACHIEVEMENT ${monthYearToText(targetConfig.monthYear)}`;
  cellF2.font = {
    name: "Calibri",
    size: 12,
    bold: true,
    color: { argb: "FF1F4E78" },
  }; // Dark blue text
  cellF2.alignment = { vertical: "middle", horizontal: "center" };
  styleRange(worksheet, "F2", "K2", {
    fill: lightBlueFill,
    border: thinBorder,
  });

  worksheet.mergeCells("L2:M2");
  const cellL2 = worksheet.getCell("L2");
  cellL2.value = "PROJECTION";
  cellL2.font = {
    name: "Calibri",
    size: 11,
    bold: true,
    color: { argb: "FF000000" },
  };
  cellL2.alignment = { vertical: "middle", horizontal: "center" };
  styleRange(worksheet, "L2", "M2", {
    fill: steelBlueFill,
    border: thinBorder,
  });

  // Row 3: Formula Row (Above Headers)
  worksheet.getRow(3).height = 25;
  const totalRowIndex = 5 + data.length;
  const boxStart = totalRowIndex + 3;
  const lightBlueFormulaFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF2F7FC" },
  }; // Very light blue for A-K
  const formulas = [
    "",
    "",
    "",
    "",
    `=D3*$E$${totalRowIndex}`,
    `=E3/$C$${boxStart + 3}`,
    "",
    "",
    `=H3/E3`,
    `=H3/$C$${boxStart + 4}`,
    `=H3-E3`,
    `=(H3/$C$${boxStart + 4})*$C$${boxStart + 3}`,
    `=L3/E3`,
  ];
  formulas.forEach((f, idx) => {
    const colNumber = idx + 1;
    const cell = worksheet.getRow(3).getCell(colNumber);
    if (f.startsWith("=")) {
      cell.value = { richText: [{ text: f }] };
    } else {
      cell.value = f;
    }
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: false,
      color: { argb: "FF1F4E78" },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };
    cell.border = { ...thinBorder };

    // Match colors of headers in a lighter/higher-contrast tone
    if (colNumber >= 1 && colNumber <= 11) {
      cell.fill = lightBlueFormulaFill;
    } else {
      cell.fill = projectionShadingFill; // FFEAEFF7
    }
  });

  // Row 4: Column Headers (Below Formulas)
  worksheet.getRow(4).height = 35;
  const headers = [
    "S.NO.",
    "IMAGE",
    "DEPARTMENT",
    "TARGET CONTRIBUTION %",
    "TARGET",
    "REQUIERD PER DAY AVG",
    "TTL QTY",
    "TTL VALUE",
    "TGT ACH %",
    "MTD AVG",
    "BAL",
    "DEPT PROJECTION",
    "DEPT ACH%",
  ];

  headers.forEach((h, idx) => {
    const colNumber = idx + 1;
    const cell = worksheet.getRow(4).getCell(colNumber);
    cell.value = h;
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: "FF000000" },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };
    cell.border = { ...thinBorder };

    // Different headers coloring
    if (colNumber >= 1 && colNumber <= 11) {
      // A to K has header blue fill
      cell.fill = headerBlueFill;
    } else {
      // L to M is steel-blue
      cell.fill = steelBlueFill;
    }
  });

  // Rows 5 to 5 + data.length - 1: Data Rows
  data.forEach((item: any, idx: number) => {
    const r = 5 + idx;
    const row = worksheet.getRow(r);
    row.height = 120; // Increased for larger product images

    row.getCell(1).value = idx + 1;
    row.getCell(1).alignment = { vertical: "middle", horizontal: "center" };

    // Image column B (2) is left empty textually, but we insert the logo image
    if (logoImageId !== undefined) {
      worksheet.addImage(logoImageId, {
        // Centered: ~20px horizontal offset (180px cell width - 140px image width)/2, ~10px vertical offset (160px cell height - 140px image height)/2
        tl: {
          col: 1,
          row: r - 1,
          nativeColOff: 20 * 9525,
          nativeRowOff: 10 * 9525,
        },
        ext: { width: 140, height: 140 },
        editAs: "oneCell",
      });
    }

    row.getCell(3).value = item.department;
    row.getCell(3).alignment = { vertical: "middle", horizontal: "left" };

    row.getCell(4).value = item.contributionPercent / 100;
    row.getCell(4).numFmt = "0.00%";
    row.getCell(4).alignment = { vertical: "middle", horizontal: "right" };

    row.getCell(5).value = {
      formula: `D${r}*$E$${totalRowIndex}`,
      result: item.target,
    };
    row.getCell(5).numFmt = "#,##0";
    row.getCell(5).alignment = { vertical: "middle", horizontal: "right" };

    row.getCell(6).value = {
      formula: `E${r}/$C$${boxStart + 3}`,
      result: item.requiredPerDayAvg,
    };
    row.getCell(6).numFmt = "#,##0";
    row.getCell(6).alignment = { vertical: "middle", horizontal: "right" };

    row.getCell(7).value = item.ttlQty;
    row.getCell(7).numFmt = "#,##0";
    row.getCell(7).alignment = { vertical: "middle", horizontal: "right" };

    row.getCell(8).value = item.ttlValue;
    row.getCell(8).numFmt = "#,##0";
    row.getCell(8).alignment = { vertical: "middle", horizontal: "right" };

    row.getCell(9).value = {
      formula: `IFERROR(H${r}/E${r},0)`,
      result: item.tgtAchPercent,
    };
    row.getCell(9).numFmt = "0.00%";
    row.getCell(9).alignment = { vertical: "middle", horizontal: "right" };

    row.getCell(10).value = {
      formula: `IFERROR(H${r}/$C$${boxStart + 4},0)`,
      result: item.mtdAvg,
    };
    row.getCell(10).numFmt = "#,##0";
    row.getCell(10).alignment = { vertical: "middle", horizontal: "right" };

    row.getCell(11).value = { formula: `H${r}-E${r}`, result: item.bal };
    row.getCell(11).numFmt = "#,##0";
    row.getCell(11).alignment = { vertical: "middle", horizontal: "right" };

    row.getCell(12).value = {
      formula: `IFERROR((H${r}/$C$${boxStart + 4})*$C$${boxStart + 3},0)`,
      result: item.deptProjection,
    };
    row.getCell(12).numFmt = "#,##0";
    row.getCell(12).alignment = { vertical: "middle", horizontal: "right" };
    row.getCell(12).fill = projectionShadingFill;

    row.getCell(13).value = {
      formula: `IFERROR(L${r}/E${r},0)`,
      result: item.deptAchPercent,
    };
    row.getCell(13).numFmt = "0.00%";
    row.getCell(13).alignment = { vertical: "middle", horizontal: "right" };
    row.getCell(13).fill = projectionShadingFill;

    for (let c = 1; c <= 13; c++) {
      row.getCell(c).border = { ...thinBorder };
      row.getCell(c).font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: "FF000000" },
      }; // Bold Calibri
    }
  });

  // TOTAL Row (Row totalRowIndex)
  const totalRow = worksheet.getRow(totalRowIndex);
  totalRow.height = 25;

  totalRow.getCell(3).value = "TOTAL"; // Column C is Department
  totalRow.getCell(4).value = {
    formula: `SUM(D5:D${totalRowIndex - 1})`,
    result: summary.totalTargetContributionPercent / 100,
  }; // Column D is Cont %
  totalRow.getCell(4).numFmt = "0.00%";

  totalRow.getCell(5).value = targetConfig.totalTarget; // Column E is Target (static to prevent circular references)
  totalRow.getCell(5).numFmt = "#,##0";

  totalRow.getCell(6).value = {
    formula: `SUM(F5:F${totalRowIndex - 1})`,
    result: summary.totalRequiredPerDayAvg,
  }; // Column F is Required Avg
  totalRow.getCell(6).numFmt = "#,##0";

  totalRow.getCell(7).value = {
    formula: `SUM(G5:G${totalRowIndex - 1})`,
    result: summary.totalTtlQty,
  }; // Column G is Qty
  totalRow.getCell(7).numFmt = "#,##0";

  totalRow.getCell(8).value = {
    formula: `SUM(H5:H${totalRowIndex - 1})`,
    result: summary.totalTtlValue,
  }; // Column H is Ttl Value
  totalRow.getCell(8).numFmt = "#,##0";

  totalRow.getCell(9).value = {
    formula: `IFERROR(H${totalRowIndex}/E${totalRowIndex},0)`,
    result: summary.totalTgtAchPercent,
  }; // Column I is Tgt Ach %
  totalRow.getCell(9).numFmt = "0.00%";

  totalRow.getCell(10).value = {
    formula: `SUM(J5:J${totalRowIndex - 1})`,
    result: summary.totalMtdAvg,
  }; // Column J is MTD Avg
  totalRow.getCell(10).numFmt = "#,##0";

  totalRow.getCell(11).value = {
    formula: `H${totalRowIndex}-E${totalRowIndex}`,
    result: summary.totalBal,
  }; // Column K is BAL
  totalRow.getCell(11).numFmt = "#,##0";

  totalRow.getCell(12).value = {
    formula: `SUM(L5:L${totalRowIndex - 1})`,
    result: summary.totalDeptProjection,
  }; // Column L is Dept Proj
  totalRow.getCell(12).numFmt = "#,##0";

  totalRow.getCell(13).value = {
    formula: `IFERROR(L${totalRowIndex}/E${totalRowIndex},0)`,
    result: summary.totalDeptAchPercent,
  }; // Column M is Dept Ach %
  totalRow.getCell(13).numFmt = "0.00%";

  for (let c = 1; c <= 13; c++) {
    const cell = totalRow.getCell(c);
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: "FF000000" },
    };
    cell.fill = greenFill;
    cell.border = { ...thinBorder };
    if (c >= 4) {
      cell.alignment = { vertical: "middle", horizontal: "right" };
    } else {
      cell.alignment = { vertical: "middle", horizontal: "center" };
    }
  }

  // Summary Box 1 starts at Row boxStart
  worksheet.getCell(`B${boxStart}`).value = "TGT";
  worksheet.getCell(`C${boxStart}`).value = { formula: `=$E$${totalRowIndex}` }; // Points to target column E
  worksheet.getCell(`C${boxStart}`).numFmt = "#,##0";

  worksheet.getCell(`B${boxStart + 1}`).value = "TTL TGT ACH";
  worksheet.getCell(`C${boxStart + 1}`).value = {
    formula: `=$H$${totalRowIndex}`,
  }; // Points to ttlValue column H
  worksheet.getCell(`C${boxStart + 1}`).numFmt = "#,##0";

  worksheet.getCell(`B${boxStart + 2}`).value = "ACHIVED TILL DATE";
  worksheet.getCell(`C${boxStart + 2}`).value = {
    formula: `=$I$${totalRowIndex}`,
  }; // Points to tgtAchPercent column I
  worksheet.getCell(`C${boxStart + 2}`).numFmt = "0.00%";

  worksheet.getCell(`B${boxStart + 3}`).value = "TOTAL DAYS";
  worksheet.getCell(`C${boxStart + 3}`).value = targetConfig.totalDays;
  worksheet.getCell(`C${boxStart + 3}`).numFmt = "0";

  worksheet.getCell(`B${boxStart + 4}`).value = "NO OF DAYS GONE";
  worksheet.getCell(`C${boxStart + 4}`).value = targetConfig.noOfDaysGone;
  worksheet.getCell(`C${boxStart + 4}`).numFmt = "0";

  worksheet.getCell(`B${boxStart + 5}`).value = "DAYS LEFT";
  worksheet.getCell(`C${boxStart + 5}`).value = {
    formula: `=C${boxStart + 3}-C${boxStart + 4}`,
  };
  worksheet.getCell(`C${boxStart + 5}`).numFmt = "0";

  worksheet.getCell(`B${boxStart + 6}`).value = "PROJECTED SALE  MONTH END";
  worksheet.getCell(`C${boxStart + 6}`).value = {
    formula: `=ROUND((C${boxStart + 1}/C${boxStart + 4})*C${boxStart + 3},0)`,
  };
  worksheet.getCell(`C${boxStart + 6}`).numFmt = "#,##0";

  worksheet.getCell(`B${boxStart + 7}`).value = "TGT ACH IN END";
  worksheet.getCell(`C${boxStart + 7}`).value = {
    formula: `=C${boxStart + 6}/C${boxStart}`,
  };
  worksheet.getCell(`C${boxStart + 7}`).numFmt = "0.00%";

  // Apply thin border and Calibri font bold to Box 1
  styleRange(worksheet, `B${boxStart}`, `C${boxStart + 7}`, {
    border: thinBorder,
    font: {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: "FF000000" },
    },
  });

  // Apply green fill ONLY to B{boxStart}:C{boxStart} (TGT)
  styleRange(worksheet, `B${boxStart}`, `C${boxStart}`, { fill: greenFill });

  for (let r = boxStart; r <= boxStart + 7; r++) {
    worksheet.getRow(r).height = 20;
    worksheet.getCell(`B${r}`).alignment = {
      vertical: "middle",
      horizontal: "left",
    };
    worksheet.getCell(`C${r}`).alignment = {
      vertical: "middle",
      horizontal: "right",
    };
  }

  // Medium border outline for Box 1
  for (let r = boxStart; r <= boxStart + 7; r++) {
    worksheet.getCell(`B${r}`).border = {
      ...worksheet.getCell(`B${r}`).border,
      left: mediumBorderSide,
    };
    worksheet.getCell(`C${r}`).border = {
      ...worksheet.getCell(`C${r}`).border,
      right: mediumBorderSide,
    };
  }
  for (let c = 2; c <= 3; c++) {
    worksheet.getCell(boxStart, c).border = {
      ...worksheet.getCell(boxStart, c).border,
      top: mediumBorderSide,
    };
    worksheet.getCell(boxStart + 7, c).border = {
      ...worksheet.getCell(boxStart + 7, c).border,
      bottom: mediumBorderSide,
    };
  }

  // Summary Box 2: D{boxStart + 1}:E{boxStart + 3}
  worksheet.getCell(`D${boxStart + 1}`).value = "TO BE ACHIVE IN VAL";
  worksheet.getCell(`E${boxStart + 1}`).value = {
    formula: `=ROUND(C${boxStart}*(C${boxStart + 4}/C${boxStart + 3}),0)`,
  };
  worksheet.getCell(`E${boxStart + 1}`).numFmt = "#,##0";

  worksheet.getCell(`D${boxStart + 2}`).value = "TO BE ACHIVE IN %";
  worksheet.getCell(`E${boxStart + 2}`).value = {
    formula: `=C${boxStart + 4}/C${boxStart + 3}`,
  };
  worksheet.getCell(`E${boxStart + 2}`).numFmt = "0.00%";

  worksheet.getCell(`D${boxStart + 3}`).value = "Growth% (+/-)";
  worksheet.getCell(`E${boxStart + 3}`).value = {
    formula: `=C${boxStart + 2}-E${boxStart + 2}`,
  };
  worksheet.getCell(`E${boxStart + 3}`).numFmt = "0.00%";

  // Fills for Box 2 cells
  const peachFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFCE4D6" },
  }; // D{boxStart + 1}:E{boxStart + 1}
  const babyBlueFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFBDD7EE" },
  }; // D{boxStart + 2}:E{boxStart + 2}
  const lightOliveFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE2F0D9" },
  }; // D{boxStart + 3}

  // Apply default text formatting and border
  styleRange(worksheet, `D${boxStart + 1}`, `E${boxStart + 3}`, {
    border: thinBorder,
    font: {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: "FF000000" },
    },
  });

  // Apply row specific fills
  styleRange(worksheet, `D${boxStart + 1}`, `E${boxStart + 1}`, {
    fill: peachFill,
  });
  styleRange(worksheet, `D${boxStart + 2}`, `E${boxStart + 2}`, {
    fill: babyBlueFill,
  });
  worksheet.getCell(`D${boxStart + 3}`).fill = lightOliveFill;

  // Apply conditional formatting on E{boxStart + 3} (Growth% cell)
  worksheet.addConditionalFormatting({
    ref: `E${boxStart + 3}`,
    rules: [
      {
        type: "cellIs",
        operator: "lessThan",
        priority: 1,
        formulae: ["0"],
        style: {
          fill: {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFFC7CE" },
          },
          font: { color: { argb: "FF9C0006" }, bold: true },
        },
      },
      {
        type: "cellIs",
        operator: "greaterThan",
        priority: 2,
        formulae: ["-0.000001"],
        style: {
          fill: {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFC6EFCE" },
          },
          font: { color: { argb: "FF006100" }, bold: true },
        },
      },
    ],
  });

  for (let r = boxStart + 1; r <= boxStart + 3; r++) {
    worksheet.getCell(`D${r}`).alignment = {
      vertical: "middle",
      horizontal: "left",
    };
    worksheet.getCell(`E${r}`).alignment = {
      vertical: "middle",
      horizontal: "right",
    };
  }

  // Medium border outline for Box 2
  const mediumBorderOrange = {
    style: "medium" as const,
    color: { argb: "FF334155" },
  };
  for (let r = boxStart + 1; r <= boxStart + 3; r++) {
    worksheet.getCell(`D${r}`).border = {
      ...worksheet.getCell(`D${r}`).border,
      left: mediumBorderOrange,
    };
    worksheet.getCell(`E${r}`).border = {
      ...worksheet.getCell(`E${r}`).border,
      right: mediumBorderOrange,
    };
  }
  for (let c = 4; c <= 5; c++) {
    worksheet.getCell(boxStart + 1, c).border = {
      ...worksheet.getCell(boxStart + 1, c).border,
      top: mediumBorderOrange,
    };
    worksheet.getCell(boxStart + 3, c).border = {
      ...worksheet.getCell(boxStart + 3, c).border,
      bottom: mediumBorderOrange,
    };
  }

  // Note row (D{boxStart + 6}:M{boxStart + 6} merged)
  worksheet.mergeCells(`D${boxStart + 6}:M${boxStart + 6}`);
  const cellNote = worksheet.getCell(`D${boxStart + 6}`);
  cellNote.value = "Note:- Sale without Display, Packaging & Consumable Items";
  cellNote.font = {
    name: "Calibri",
    size: 9,
    bold: true,
    color: { argb: "FF000000" },
  };
  cellNote.alignment = { vertical: "middle", horizontal: "center" };
  styleRange(worksheet, `D${boxStart + 6}`, `M${boxStart + 6}`, {
    border: thinBorder,
  });

  // Yellow Bar row (D{boxStart + 7}:M{boxStart + 7} merged)
  worksheet.mergeCells(`D${boxStart + 7}:M${boxStart + 7}`);
  const cellYellow = worksheet.getCell(`D${boxStart + 7}`);
  cellYellow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFFFF00" },
  }; // pure yellow
  styleRange(worksheet, `D${boxStart + 7}`, `M${boxStart + 7}`, {
    border: thinBorder,
  });

  await workbook.xlsx.write(res);
  res.end();
};
