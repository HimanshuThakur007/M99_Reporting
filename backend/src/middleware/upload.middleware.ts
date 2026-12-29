import path from "path";
import multer from "multer";

const ALLOWED_SPREADSHEET_EXTENSIONS = new Set([".xlsx", ".xls", ".csv"]);
const ALLOWED_SPREADSHEET_MIMES = new Set([
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "text/csv",
  "application/csv",
  "application/octet-stream",
]);

/**
 * Creates a multer upload middleware restricted to spreadsheet files (.xlsx, .xls, .csv).
 */
export function createSpreadsheetUpload(maxFileSizeBytes: number) {
  return multer({
    dest: "uploads/",
    limits: { fileSize: maxFileSizeBytes },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase();
      if (!ALLOWED_SPREADSHEET_EXTENSIONS.has(ext)) {
        cb(new Error("Invalid file type. Only .xlsx, .xls, and .csv files are allowed."));
        return;
      }
      if (file.mimetype && !ALLOWED_SPREADSHEET_MIMES.has(file.mimetype.toLowerCase())) {
        cb(new Error("Invalid file MIME type. Only spreadsheet files are allowed."));
        return;
      }
      cb(null, true);
    },
  });
}
