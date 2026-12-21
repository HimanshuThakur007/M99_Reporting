import { stripHiddenColumnsFromWorkbook } from "../../../utils/excelHiddenColumns";
import {
  formatActiveFiltersSummary,
  prependActiveFiltersRow,
} from "../../../utils/excelActiveFilters";
import { useState, useMemo, useCallback } from "react";
import type ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { PO_TRACKING_DATA } from "../data/poTrackingData";
import type { PoTrackingRow } from "../types/poTracking.types";

export function usePoTracking() {
  const [data, setData] = useState<PoTrackingRow[]>(PO_TRACKING_DATA);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Totals for pinned bottom row
  const pinnedBottomRowData = useMemo(() => {
    const totalPoQty = data.reduce((sum, r) => sum + (Number(r.poQty) || 0), 0);
    const totalPoValPur = data.reduce(
      (sum, r) => sum + (Number(r.poValueOfPurRate) || 0),
      0
    );
    const totalPoValSp = data.reduce(
      (sum, r) => sum + (Number(r.poValueOfSp) || 0),
      0
    );
    const totalGrnQty = data.reduce(
      (sum, r) => sum + (Number(r.grnQty) || 0),
      0
    );
    const totalGrnValPur = data.reduce(
      (sum, r) => sum + (Number(r.grnValueOnPur) || 0),
      0
    );
    const totalGrnValSp = data.reduce(
      (sum, r) => sum + (Number(r.grnValueOfSp) || 0),
      0
    );
    const totalShortQty = data.reduce(
      (sum, r) => sum + (Number(r.shortQty) || 0),
      0
    );
    const totalPendingQty = data.reduce(
      (sum, r) => sum + (Number(r.pendingPoQty) || 0),
      0
    );
    const totalPendingValSp = data.reduce(
      (sum, r) => sum + (Number(r.pendingValueOfSp) || 0),
      0
    );
    const totalCancelQty = data.reduce(
      (sum, r) => sum + (Number(r.cancelPoQty) || 0),
      0
    );
    const totalAsnQty = data.reduce(
      (sum, r) => sum + (Number(r.asnQty) || 0),
      0
    );
    const totalQcRejQty = data.reduce(
      (sum, r) => sum + (Number(r.qcRejectionQty) || 0),
      0
    );
    const totalQcRejValPur = data.reduce(
      (sum, r) => sum + (Number(r.qcRejectionValueOfPur) || 0),
      0
    );
    const totalQcRejValSp = data.reduce(
      (sum, r) => sum + (Number(r.qcRejectionValueOfSp) || 0),
      0
    );
    const totalUnderQc = data.reduce(
      (sum, r) => sum + (Number(r.underQcWarehouse) || 0),
      0
    );

    return [
      {
        sno: "" as any,
        departmentName: "",
        category: "",
        subCategory: "",
        itemStatus: "",
        impLocal: "",
        barcode: "",
        itemDescription: "TOTAL",
        poNo: "",
        poDate: "",
        deliveryDate: "",
        basicRate: null,
        purRate: null,
        saleRate: null,
        mrp: null,
        poQty: totalPoQty,
        poValueOfPurRate: totalPoValPur,
        poValueOfSp: totalPoValSp,
        grnDate: "",
        grnNo: "",
        grnQty: totalGrnQty,
        grnValueOnPur: totalGrnValPur,
        grnValueOfSp: totalGrnValSp,
        fillRate: null,
        shortQty: totalShortQty,
        pendingPoQty: totalPendingQty,
        pendingValueOfSp: totalPendingValSp,
        cancelPoQty: totalCancelQty,
        cancelPoDate: "",
        asnNo: "",
        asnQty: totalAsnQty,
        qcRejectionQty: totalQcRejQty,
        qcRejectionValueOfPur: totalQcRejValPur,
        qcRejectionValueOfSp: totalQcRejValSp,
        underQcWarehouse: totalUnderQc,
        rejectionPercent: null,
        lastPurchaseDate: "",
        remark: "",
      },
    ];
  }, [data]);

  const refreshData = useCallback(() => {
    setIsLoading(true);
    setTimeout(() => {
      setData([...PO_TRACKING_DATA]);
      setIsLoading(false);
    }, 400);
  }, []);

  const exportToExcel = useCallback(async () => {
    try {
      const { default: ExcelJS } = await import("exceljs");

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Reporting App";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("PO Tracking", {
        views: [{ showGridLines: true }],
      });

      // Header Fill: Default theme primary navy blue (#264796)
      const headerPrimaryFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF264796" },
      };

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "thin", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };

      const totalBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FF000000" } },
        left: { style: "thin", color: { argb: "FF000000" } },
        bottom: { style: "double", color: { argb: "FF000000" } },
        right: { style: "thin", color: { argb: "FF000000" } },
      };

      const headers = [
        "S.NO.",
        "DEPARTMENT NAME",
        "CATEGORY",
        "SUB CATEGORY",
        "ITEM STATUS",
        "IMP / LOCAL",
        "BARCODE",
        "ITEM DESCRIPTION",
        "PO NO",
        "PO DATE",
        "DELIVERY DATE",
        "BASIC RATE",
        "PUR RATE",
        "SALE RATE",
        "MRP",
        "PO QTY",
        "PO VALUE OF PUR RATE",
        "PO VALUE OF SP",
        "GRN DATE",
        "GRN NO.",
        "GRN QTY",
        "GRN VALUE ON PUR",
        "GRN VALUE OF SP",
        "FILL RATE",
        "SHORT QTY",
        "PENDING P.O QTY",
        "PENDING VALUE OF SP",
        "CANCEL P.O QTY",
        "CANCEL P.O DATE",
        "ASN NO.",
        "ASN QTY",
        "Q.C REJECTION QTY",
        "Q.C REJECTION VALUE OF PUR",
        "Q.C REJECTION VALUE OF SP",
        "UNDER QC IN WAREHOUSE GODOWN",
        "REJECTION %",
        "LAST PURCHASE DATE",
        "REMARK",
      ];

      const headerRow = worksheet.addRow(headers);
      headerRow.height = 30;

      headerRow.eachCell((cell) => {
        cell.fill = headerPrimaryFill;
        cell.font = { bold: true, size: 9, name: "Calibri", color: { argb: "FFFFFFFF" } };
        cell.alignment = {
          vertical: "middle",
          horizontal: "center",
          wrapText: true,
        };
        cell.border = thinBorder;
      });

      // Data Rows
      data.forEach((row, idx) => {
        const dataRow = worksheet.addRow([
          Number(idx + 1),
          row.departmentName,
          row.category,
          row.subCategory,
          row.itemStatus,
          row.impLocal,
          row.barcode,
          row.itemDescription,
          row.poNo,
          row.poDate,
          row.deliveryDate,
          row.basicRate ?? "",
          row.purRate ?? "",
          row.saleRate ?? "",
          row.mrp ?? "",
          row.poQty ?? "",
          row.poValueOfPurRate ?? "",
          row.poValueOfSp ?? "",
          row.grnDate,
          row.grnNo,
          row.grnQty ?? "",
          row.grnValueOnPur ?? "",
          row.grnValueOfSp ?? "",
          row.fillRate ?? "",
          row.shortQty ?? "",
          row.pendingPoQty ?? "",
          row.pendingValueOfSp ?? "",
          row.cancelPoQty ?? "",
          row.cancelPoDate,
          row.asnNo,
          row.asnQty ?? "",
          row.qcRejectionQty ?? "",
          row.qcRejectionValueOfPur ?? "",
          row.qcRejectionValueOfSp ?? "",
          row.underQcWarehouse ?? "",
          row.rejectionPercent ?? "",
          row.lastPurchaseDate,
          row.remark,
        ]);
        dataRow.height = 20;

        dataRow.eachCell((cell, colNumber) => {
          cell.font = { size: 9, name: "Calibri" };
          cell.border = thinBorder;
          if (colNumber === 1) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
            cell.numFmt = "0";
          } else if (
            [12, 13, 14, 15, 16, 17, 18, 21, 22, 23, 25, 26, 27, 28, 31, 32, 33, 34, 35].includes(
              colNumber
            )
          ) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            if (typeof cell.value === "number") {
              cell.numFmt = "#,##0";
            }
          } else if ([5, 6, 7, 9, 10, 11, 19, 20, 24, 29, 30, 36, 37].includes(colNumber)) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      });

      // Total Row
      const tot = pinnedBottomRowData[0];
      const totalRow = worksheet.addRow([
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "TOTAL",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        tot.poQty ?? "",
        tot.poValueOfPurRate ?? "",
        tot.poValueOfSp ?? "",
        "",
        "",
        tot.grnQty ?? "",
        tot.grnValueOnPur ?? "",
        tot.grnValueOfSp ?? "",
        "",
        tot.shortQty ?? "",
        tot.pendingPoQty ?? "",
        tot.pendingValueOfSp ?? "",
        tot.cancelPoQty ?? "",
        "",
        "",
        tot.asnQty ?? "",
        tot.qcRejectionQty ?? "",
        tot.qcRejectionValueOfPur ?? "",
        tot.qcRejectionValueOfSp ?? "",
        tot.underQcWarehouse ?? "",
        "",
        "",
        "",
      ]);
      totalRow.height = 22;

      totalRow.eachCell((cell, colNumber) => {
        cell.font = { bold: true, size: 9, name: "Calibri" };
        cell.border = totalBorder;
        if (colNumber === 8) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else if (
          [16, 17, 18, 21, 22, 23, 25, 26, 27, 28, 31, 32, 33, 34, 35].includes(
            colNumber
          )
        ) {
          cell.alignment = { vertical: "middle", horizontal: "right" };
          if (typeof cell.value === "number") {
            cell.numFmt = "#,##0";
          }
        }
      });

      // Auto fit column widths
      worksheet.columns.forEach((column) => {
        column.width = 16;
      });
      worksheet.getColumn(1).width = 8;
      worksheet.getColumn(2).width = 22;
      worksheet.getColumn(3).width = 20;
      worksheet.getColumn(4).width = 20;
      worksheet.getColumn(7).width = 16;
      worksheet.getColumn(8).width = 34;

      prependActiveFiltersRow(
        worksheet,
        formatActiveFiltersSummary([]),
        worksheet.columnCount || 12,
      );

      stripHiddenColumnsFromWorkbook(workbook);
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      saveAs(
        blob,
        `PO TRACKING REPORT_${new Date().toISOString().split("T")[0]}.xlsx`
      );
    } catch (err) {
      console.error("Failed to export PO tracking Excel:", err);
    }
  }, [data, pinnedBottomRowData]);

  return {
    data,
    pinnedBottomRowData,
    isLoading,
    refreshData,
    exportToExcel,
  };
}
