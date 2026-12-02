import ExcelJS from "exceljs";
import path from "path";
import fs from "fs";

interface SimpleReportRow {
  reportIndexFormat: string;
  remarks: string;
  ui: string;
  liveData: string;
}

const tableData: SimpleReportRow[] = [
  {
    reportIndexFormat: "1.ITEM WISE DAY WISE CONSOLIDATED SALE REPORT",
    remarks: "Attached format",
    ui: "done",
    liveData: "done"
  },
  {
    reportIndexFormat: "2.BRANCH WISE DAY & DATE WISE SALE REPORT",
    remarks: "Attached format",
    ui: "done",
    liveData: "done"
  },
  {
    reportIndexFormat: "3.BRANCH WISE STOCK & SALE REPORT",
    remarks: "Already mail to Ravi Ji by u",
    ui: "done",
    liveData: "done"
  },
  {
    reportIndexFormat: "4.DAILY IMPORT - LOCAL  SALE CONT%",
    remarks: "Already mail to Ravi Ji by u",
    ui: "done",
    liveData: "done"
  },
  {
    reportIndexFormat: "5.DAILY MARGIN REPORT",
    remarks: "Already mail to Ravi Ji by u",
    ui: "done",
    liveData: "done"
  },
  {
    reportIndexFormat: "6.DAY-WISE STOCK AND SALE REPORT STORE WISE",
    remarks: "Already mail to Ravi Ji by u",
    ui: "done",
    liveData: "done"
  },
  {
    reportIndexFormat: "7.ITEM WISE MONTHLY MARGIN REPORT COMPARISION",
    remarks: "Already mail to Ravi Ji by u",
    ui: "done",
    liveData: "done"
  },
  {
    reportIndexFormat: "8.LOCAL- ALL VENDOR & SUB CATEGORY WISE SALE VALUE",
    remarks: "Already mail to Ravi Ji by u",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "9.LOCAL IMPORT- MTD SALE & CLOSING STK",
    remarks: "Already mail to Ravi Ji by u",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "10.LOCAL-IMPORT DEPT WISE MARGIN REPORT",
    remarks: "Already mail to Ravi Ji by u",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "11.LOCAL-IMPORT SUB-CATEGORY WISE TARGET VS. ACHIEVEMENT",
    remarks: "Already mail to Ravi Ji by u",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "12.SUB CAT WISE HOLDING INVENTORY & PENDING PO REPORT",
    remarks: "Already mail to Ravi Ji by u",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "13.TARGET VS ACHIEVMENT OF MAY-2026",
    remarks: "Already mail to Ravi Ji by u",
    ui: "done",
    liveData: "done"
  },
  {
    reportIndexFormat: "14.VENDOR WISE MARGIN REPORT",
    remarks: "Already mail to Ravi Ji by u",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "15.GRN REPORT HISTORY",
    remarks: "Attached format",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "16.ITEM WISE MONTH WISE SALE & STOCK",
    remarks: "Attached format",
    ui: "done",
    liveData: "done"
  },
  {
    reportIndexFormat: "17.MONTHLY SALE REPORT WITH QTY & VALUE",
    remarks: "Attached format",
    ui: "done",
    liveData: "done"
  },
  {
    reportIndexFormat: "18 NEW LAUNCH ITEM REPORT SALE PERFORMENCE",
    remarks: "Attached format",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "19.OTB FORMAT LOCAL",
    remarks: "Attached format",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "20.PO TRACKING REPORT",
    remarks: "Attached format",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "21.BRANCH WISE  HOURLY SALE REPORT",
    remarks: "Attached format",
    ui: "",
    liveData: ""
  },
  {
    reportIndexFormat: "22.SCHEME CAMPAIGN REPORT ITEM WISE",
    remarks: "Attached format",
    ui: "",
    liveData: ""
  },
  {
    reportIndexFormat: "23.ITEM DIRECTORY FORMAT",
    remarks: "Attached format",
    ui: "done",
    liveData: "done"
  },
  {
    reportIndexFormat: "24.PENDING GIT - WH TO STORES PENDING STO - ITEM WISE",
    remarks: "Attached format",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "25.BRANCH WISE CONSOLIDATED STOCK REPORT",
    remarks: "Attached format",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "26.PURCHASE (GRN) (SUMMARY) FROM DATE RANGE",
    remarks: "Attached format",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "27.PENDING_PO_REPORT ITEM WISE",
    remarks: "Attached format",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "28.WAREHOUSE_PACKED_ITEM WISE QTY & VALUE .",
    remarks: "Attached format",
    ui: "done",
    liveData: "done"
  },
  {
    reportIndexFormat: "29.STOCK TRANSFER REPORT FROM WAREHOUSE TO STORE SUMMURY ",
    remarks: "Attached format",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "30.UNDER QC STOCK REPORT ITEM WISE",
    remarks: "Attached format",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "31.LAST GRN DATE",
    remarks: "Attached format",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "32.ITEM WISE WEEKLY SALE PERFORMANCE",
    remarks: "Attached format",
    ui: "done",
    liveData: ""
  },
  {
    reportIndexFormat: "SALE COMPARISON Y TO Y (MONTH TO MONTH) (BRANCH WISE & DEPARTMENT WISE)",
    remarks: "Pending",
    ui: "done",
    liveData: ""
  }
];

async function createExactReport() {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Reporting App";
  workbook.lastModifiedBy = "Reporting App";
  workbook.created = new Date();
  workbook.modified = new Date();

  const ws = workbook.addWorksheet("Report Index Format", {
    views: [{ state: "frozen", ySplit: 1 }]
  });

  // Exactly 4 columns requested by user
  ws.columns = [
    { header: "REPORT INDEX FORMAT", key: "reportIndexFormat", width: 65 },
    { header: "REMARKS", key: "remarks", width: 35 },
    { header: "UI", key: "ui", width: 16 },
    { header: "LIVE DATA", key: "liveData", width: 16 }
  ];

  // Header styling: Dark blue #2F5597 with white bold text
  const headerRow = ws.getRow(1);
  headerRow.height = 28;

  for (let c = 1; c <= 4; c++) {
    const cell = headerRow.getCell(c);
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "1F4E78" } // Classic Professional Dark Navy
    };
    cell.alignment = {
      horizontal: c > 2 ? "center" : "left",
      vertical: "middle"
    };
    cell.border = {
      top: { style: "medium", color: { argb: "000000" } },
      bottom: { style: "medium", color: { argb: "000000" } },
      left: { style: "thin", color: { argb: "FFFFFF" } },
      right: { style: "thin", color: { argb: "FFFFFF" } }
    };
  }

  // Populate rows
  tableData.forEach((item, index) => {
    const rowNum = 2 + index;
    const row = ws.getRow(rowNum);
    row.height = 24;

    row.getCell(1).value = item.reportIndexFormat;
    row.getCell(2).value = item.remarks;
    row.getCell(3).value = item.ui;
    row.getCell(4).value = item.liveData;

    // Borders and font for each cell
    for (let c = 1; c <= 4; c++) {
      const cell = row.getCell(c);
      cell.font = { name: "Calibri", size: 10 };
      cell.border = {
        top: { style: "thin", color: { argb: "D9D9D9" } },
        bottom: { style: "thin", color: { argb: "D9D9D9" } },
        left: { style: "thin", color: { argb: "D9D9D9" } },
        right: { style: "thin", color: { argb: "D9D9D9" } }
      };

      if (c <= 2) {
        cell.alignment = { horizontal: "left", vertical: "middle" };
      } else {
        cell.alignment = { horizontal: "center", vertical: "middle" };
      }
    }

    // Bold title
    row.getCell(1).font = { name: "Calibri", size: 10, bold: true };

    // Format UI cell
    const uiCell = row.getCell(3);
    if (item.ui.toLowerCase() === "done") {
      uiCell.value = "done";
      uiCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "E2EFDA" } // Soft light green
      };
      uiCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "375623" } }; // Dark green text
    }

    // Format Live Data cell
    const liveCell = row.getCell(4);
    if (item.liveData.toLowerCase() === "done") {
      liveCell.value = "done";
      liveCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "E2EFDA" } // Soft light green
      };
      liveCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "375623" } }; // Dark green text
    }
  });

  // Enable AutoFilter
  ws.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1 + tableData.length, column: 4 }
  };

  const primaryFilePath = path.resolve(process.cwd(), "Reports_Index_Format_Status.xlsx");
  const artifactDir = "/Users/himanshu/.gemini/antigravity/brain/935b8f48-ee47-4ace-9fa2-4f9db8942658";
  const artifactFilePath = path.join(artifactDir, "Reports_Index_Format_Status.xlsx");

  await workbook.xlsx.writeFile(primaryFilePath);
  console.log(`Excel file successfully created at: ${primaryFilePath}`);

  if (fs.existsSync(artifactDir)) {
    fs.copyFileSync(primaryFilePath, artifactFilePath);
    console.log(`Excel file successfully copied to artifact directory: ${artifactFilePath}`);
  }

  return { primaryFilePath, artifactFilePath };
}

createExactReport()
  .then(res => console.log("Success:", res))
  .catch(err => {
    console.error("Error:", err);
    process.exit(1);
  });
