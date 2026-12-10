import { saveAs } from "file-saver";
import { getRouteHiddenColumns } from "../components/GridTable/columnVisibilityRegistry";

interface ExportExcelProps {
  exportColumnDefs: any[];
  rowData?: any[];
  pinnedBottomRowData?: any[];
  reportHeader?: any;
  leftHeaders?: string[];
  rightHeaders?: string[];
  headerData?: string[];
  footerData?: string[];
  Caption?: any;
  RptColWidthInfo?: number[];
  RptColAlignInfo?: (
    | "left"
    | "center"
    | "right"
    | "justify"
    | "fill"
    | "centerContinuous"
    | "distributed"
  )[];
  CPrintName?: string;
  CAddress1?: string;
  CAddress2?: string;
  CAddress3?: string;
  CAddress4?: string;
}

export const exportExcel = async ({
  exportColumnDefs,
  rowData = [],
  pinnedBottomRowData = [],
  reportHeader = { RptName: "" },
  leftHeaders = [],
  rightHeaders = [],
  headerData = [],
  footerData = [],
  Caption,
  RptColWidthInfo = [],
  RptColAlignInfo = [],
  CPrintName = "",
  CAddress1 = "",
  CAddress2 = "",
  CAddress3 = "",
  CAddress4 = "",
}: ExportExcelProps) => {
  const { default: ExcelJS } = await import("exceljs");

  const workbook = new ExcelJS.Workbook();

  const worksheet = workbook.addWorksheet("Report", {
    pageSetup: {
      fitToPage: true,
      fitToWidth: 1,
    },
  });

  const { fields: hiddenFields, headers: hiddenHeaders } = getRouteHiddenColumns();
  const visibleExportCols = exportColumnDefs.filter((col) => {
    if (col.hide) return false;
    if (col.field && hiddenFields.has(col.field)) return false;
    const hdr = String(col.headerName || col.field || "").trim().toLowerCase();
    if (hdr && hiddenHeaders.has(hdr)) return false;
    return true;
  });

  const headers = visibleExportCols.map(
    (col) => col.headerName || col.field || ""
  );

  const colCount = headers.length;

  // ================= Column Width =================
  const CHAR_WIDTH_PX = 7;
  const MAX_WIDTH_PX = 200;
  const EXCEL_WIDTH_FACTOR = 0.142;

  const columnWidths =
    RptColWidthInfo.length > 0
      ? RptColWidthInfo.map((charCount) => {
          const px = Math.min(charCount * CHAR_WIDTH_PX, MAX_WIDTH_PX);
          return Math.max(8, Math.round(px * EXCEL_WIDTH_FACTOR));
        })
      : headers.map((h) => Math.min(Math.max(h.length * 1.2, 10), 50));

  worksheet.columns = visibleExportCols.map((_, i) => ({
    header: headers[i],
    key: `col${i}`,
    width: columnWidths[i],
  }));

  // ================= Header Style =================
  const headerFill = {
    type: "pattern" as const,
    pattern: "solid" as const,
    fgColor: {
      argb: "FF4169E1",
    },
  };

  const headerRow = worksheet.getRow(1);

  headerRow.eachCell((cell) => {
    cell.fill = headerFill;

    cell.font = {
      bold: true,
      color: {
        argb: "FFFFFFFF",
      },
    };

    cell.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };

    cell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };
  });

  let rowIndex = 2;

  // ================= Company Header =================
  const addCenteredRow = (
    text: string,
    fontSize = 12,
    bold = false
  ) => {
    if (!text) return rowIndex;

    worksheet.mergeCells(
      `A${rowIndex}:${String.fromCharCode(64 + colCount)}${rowIndex}`
    );

    const cell = worksheet.getCell(`A${rowIndex}`);

    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
    };

    cell.font = {
      size: fontSize,
      bold,
      color: {
        argb: "FF000000",
      },
    };

    rowIndex++;

    return rowIndex;
  };

  if (CPrintName) addCenteredRow(CPrintName, 16, true);

  if (CAddress1 || CAddress2) {
    const addr = [CAddress1, CAddress2].filter(Boolean).join(", ");

    if (addr) {
      addCenteredRow(addr, 10);
    }
  }

  if (CAddress3 || CAddress4) {
    const addr = [CAddress3, CAddress4].filter(Boolean).join(", ");

    if (addr) {
      addCenteredRow(addr, 10);
    }
  }

  if (reportHeader?.RptName) {
    addCenteredRow(reportHeader.RptName, 14, true);
  }

  // ================= Left Right Headers =================
  const maxHeaderLines = Math.max(
    leftHeaders.length,
    rightHeaders.length
  );

  if (maxHeaderLines > 0) {
    for (let i = 0; i < maxHeaderLines; i++) {
      const row = worksheet.addRow(Array(colCount).fill(""));

      if (leftHeaders[i]) {
        row.getCell(1).value = leftHeaders[i];

        row.getCell(1).font = {
          size: 10,
          color: {
            argb: "FF666666",
          },
        };

        row.getCell(1).alignment = {
          horizontal: "left",
        };
      }

      if (rightHeaders[i]) {
        row.getCell(colCount).value = rightHeaders[i];

        row.getCell(colCount).font = {
          size: 10,
          color: {
            argb: "FF666666",
          },
        };

        row.getCell(colCount).alignment = {
          horizontal: "right",
        };
      }

      rowIndex++;
    }
  }

  // ================= Header Data =================
  if (headerData.length > 0) {
    headerData.forEach((header) => {
      const row = worksheet.addRow([
        "",
        "",
        ...Array(colCount - 2).fill(""),
        header,
      ]);

      const cell = row.getCell(colCount);

      cell.font = {
        bold: true,
        color: {
          argb: "FF666666",
        },
      };

      cell.alignment = {
        horizontal: "right",
      };

      rowIndex++;
    });
  }

  // ================= Data Rows =================
  const alignMap: Record<string, "left" | "center" | "right"> = {
    left: "left",
    center: "center",
    right: "right",
  };

  rowData.forEach((row) => {
    const values = visibleExportCols.map(
      (col) => row[col.field || ""] ?? ""
    );

    const excelRow = worksheet.addRow(values);

    values.forEach((_, i) => {
      const align = RptColAlignInfo[i];

      const hAlign =
        align && align in alignMap
          ? alignMap[align]
          : "left";

      excelRow.getCell(i + 1).alignment = {
        horizontal: hAlign,
        wrapText: true,
      };
    });

    rowIndex++;
  });

  // ================= Footer Rows =================
  pinnedBottomRowData.forEach((row) => {
    const values = visibleExportCols.map(
      (col) => row[col.field || ""] ?? ""
    );

    const excelRow = worksheet.addRow(values);

    values.forEach((_, i) => {
      const align = RptColAlignInfo[i];

      const hAlign =
        align && align in alignMap
          ? alignMap[align]
          : "left";

      excelRow.getCell(i + 1).alignment = {
        horizontal: hAlign,
        wrapText: true,
      };

      excelRow.getCell(i + 1).font = {
        bold: true,
      };
    });

    rowIndex++;
  });

  // ================= Footer Data =================
  if (footerData.length > 0) {
    footerData.forEach((footer) => {
      const row = worksheet.addRow([
        "",
        "",
        ...Array(colCount - 2).fill(""),
        footer,
      ]);

      const cell = row.getCell(colCount);

      cell.font = {
        bold: true,
        color: {
          argb: "FF666666",
        },
      };

      cell.alignment = {
        horizontal: "right",
      };

      rowIndex++;
    });
  }

  // ================= Save =================
  const buffer = await workbook.xlsx.writeBuffer();

  const blob = new Blob([buffer], {
    type: "application/octet-stream",
  });

  saveAs(
    blob,
    `${Caption || reportHeader?.RptName || "Report"}.xlsx`
  );
};