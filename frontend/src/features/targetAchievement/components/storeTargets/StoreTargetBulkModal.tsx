import React, { useState, useEffect, useCallback } from "react";
import {
  Upload,
  X,
  FileSpreadsheet,
  FileDown,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { getDaysInMonth } from "../../hooks/useStoreTargets";
import { formatINR } from "../../utils/formatters";

interface StoreTargetBulkModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedMonth: string;
  defaultPeriodName?: string;
  defaultTargetDays?: number;
  isLoading: boolean;
  onDownloadTemplate: () => void;
  onBulkUpload: (
    file: File,
    options?: { monthYear?: string; periodName?: string; targetDays?: number },
    onProgress?: (percent: number) => void
  ) => Promise<{ success: boolean; count?: number; monthYear?: string; message?: string }>;
}

export const StoreTargetBulkModal: React.FC<StoreTargetBulkModalProps> = ({
  isOpen,
  onClose,
  selectedMonth,
  defaultPeriodName,
  defaultTargetDays,
  isLoading,
  onDownloadTemplate,
  onBulkUpload,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [monthYear, setMonthYear] = useState("");
  const [periodName, setPeriodName] = useState("");
  const [targetDays, setTargetDays] = useState<number | "">("");
  const [previewRows, setPreviewRows] = useState<any[]>([]);
  const [isParsingExcel, setIsParsingExcel] = useState(false);
  const [progress, setProgress] = useState<number>(0);
  const [status, setStatus] = useState<{
    type: "success" | "error" | null;
    message: string;
  }>({ type: null, message: "" });

  useEffect(() => {
    if (!isOpen) return;
    const activeM = selectedMonth || "OCT-2026";
    setFile(null);
    setPreviewRows([]);
    setProgress(0);
    setStatus({ type: null, message: "" });
    setMonthYear(activeM);
    setPeriodName(defaultPeriodName || `TARGET (${activeM})`);
    setTargetDays(defaultTargetDays || getDaysInMonth(activeM));
  }, [isOpen, selectedMonth, defaultPeriodName, defaultTargetDays]);

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        const selectedFile = e.target.files[0];
        setFile(selectedFile);
        setStatus({ type: null, message: "" });
        setProgress(0);
        setIsParsingExcel(true);
        setPreviewRows([]);

        try {
          const buffer = await selectedFile.arrayBuffer();
          const { default: ExcelJS } = await import("exceljs");

          const workbook = new ExcelJS.Workbook();
          await workbook.xlsx.load(buffer);
          const worksheet =
            workbook.worksheets.find((w) =>
              w.name.toLowerCase().includes("target")
            ) || workbook.worksheets[0];

          if (worksheet) {
            let detectedMonth = "";
            let detectedDays: number | "" = "";
            let detectedPeriod = "";

            for (let r = 1; r <= 3; r++) {
              const row = worksheet.getRow(r);
              for (let c = 1; c <= 8; c++) {
                const text = (
                  row.getCell(c).text ||
                  row.getCell(c).value?.toString() ||
                  ""
                ).trim();
                if (!detectedMonth) {
                  const mMatch = text.match(/TARGET\s*\(\s*([^)]+)\s*\)/i);
                  if (mMatch && !mMatch[1].toLowerCase().includes("nov")) {
                    detectedMonth = mMatch[1].trim().toUpperCase();
                  }
                }
                if (!detectedDays) {
                  const dMatch = text.match(/(\d+)\s*DAYS/i);
                  if (dMatch) detectedDays = parseInt(dMatch[1], 10);
                }
                if (!detectedPeriod) {
                  const pMatch = text.match(/TARGET\s*\(\s*(\d+[^\)]+)\s*\)/i);
                  if (pMatch) detectedPeriod = pMatch[1].trim();
                }
              }
            }

            const activeM = detectedMonth || selectedMonth || "OCT-2026";
            setMonthYear(activeM);
            setTargetDays(
              detectedDays || defaultTargetDays || getDaysInMonth(activeM)
            );
            setPeriodName(
              detectedPeriod || defaultPeriodName || `TARGET (${activeM})`
            );

            let headerRow = 2;
            for (let r = 1; r <= 5; r++) {
              const rowText = worksheet.getRow(r).values?.toString() || "";
              if (rowText.toUpperCase().includes("BRANCH")) {
                headerRow = r;
                break;
              }
            }

            const rows: any[] = [];
            for (let r = headerRow + 1; r <= headerRow + 15; r++) {
              const row = worksheet.getRow(r);
              const branchVal = (
                row.getCell(2).text ||
                row.getCell(2).value?.toString() ||
                ""
              ).trim();
              const storeVal = (
                row.getCell(3).text ||
                row.getCell(3).value?.toString() ||
                ""
              ).trim();
              const regVal = (
                row.getCell(4).text ||
                row.getCell(4).value?.toString() ||
                ""
              ).trim();
              const tgtVal = row.getCell(5).value;
              const tgtNum =
                typeof tgtVal === "number"
                  ? tgtVal
                  : parseFloat(String(tgtVal || "").replace(/[^\d.-]/g, "")) ||
                    0;

              if (branchVal && storeVal && !storeVal.toUpperCase().includes("TOTAL")) {
                rows.push({
                  srNo: row.getCell(1).value || rows.length + 1,
                  branchCode: branchVal,
                  storeName: storeVal,
                  region: regVal,
                  target: tgtNum,
                });
              }
            }

            setPreviewRows(rows);
          }
        } catch (err: any) {
          console.error("Error previewing target excel:", err);
        } finally {
          setIsParsingExcel(false);
        }
      }
    },
    [selectedMonth, defaultTargetDays, defaultPeriodName]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setStatus({
        type: "error",
        message: "Please select an Excel file to upload.",
      });
      return;
    }

    setProgress(20);
    const res = await onBulkUpload(
      file,
      {
        monthYear: monthYear.trim() || undefined,
        periodName: periodName.trim() || undefined,
        targetDays: targetDays ? Number(targetDays) : undefined,
      },
      (p) => setProgress(p)
    );

    if (res.success) {
      setProgress(100);
      setStatus({
        type: "success",
        message: `Successfully uploaded ${res.count} store targets for ${res.monthYear}!`,
      });
      setTimeout(() => {
        onClose();
        setFile(null);
        setPreviewRows([]);
      }, 1200);
    } else {
      setStatus({
        type: "error",
        message: res.message || "Bulk upload failed. Please verify format.",
      });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#0d1424] rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 max-w-2xl w-full overflow-hidden animate-scaleIn">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-2">
            <Upload size={16} className="text-primary" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Bulk Upload Store Targets via Excel
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {status.message && (
            <div
              className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                status.type === "success"
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
                  : "bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60"
              }`}
            >
              {status.type === "success" ? (
                <CheckCircle2 size={14} />
              ) : (
                <AlertCircle size={14} />
              )}
              <span>{status.message}</span>
            </div>
          )}

          {/* Format Requirements Info Banner */}
          <div className="bg-accent/10 dark:bg-accent/15 border border-accent/25 rounded-lg p-3 text-xs text-slate-800 dark:text-slate-200">
            <div className="font-bold flex items-center justify-between">
              <span>Excel Sheet Format Requirements:</span>
              <button
                type="button"
                onClick={onDownloadTemplate}
                className="text-primary underline font-semibold hover:opacity-80 flex items-center gap-1 cursor-pointer"
              >
                <FileDown size={12} />
                Download Sample Excel
              </button>
            </div>
            <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Row 1: <code className="bg-white/80 dark:bg-slate-800 px-1 rounded">TARGET ( OCT-2026)</code> and{" "}
              <code className="bg-white/80 dark:bg-slate-800 px-1 rounded">
                {targetDays || getDaysInMonth(monthYear || selectedMonth)} DAYS
              </code>{" "}
              (e.g. 30, 31, 46 DAYS)
              <br />
              Columns: <code className="bg-white/80 dark:bg-slate-800 px-1 rounded">SR. No.</code> |{" "}
              <code className="bg-white/80 dark:bg-slate-800 px-1 rounded">BRANCH CODE</code> |{" "}
              <code className="bg-white/80 dark:bg-slate-800 px-1 rounded">STORES</code> |{" "}
              <code className="bg-white/80 dark:bg-slate-800 px-1 rounded">REGION</code> |{" "}
              <code className="bg-white/80 dark:bg-slate-800 px-1 rounded">TARGET (1st OCT - 15th NOV)</code>
            </div>
          </div>

          {/* File Upload Dropzone */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              Select Excel File (.xlsx, .xls) *
            </label>
            <div className="border-2 border-dashed border-slate-200 dark:border-slate-750 hover:border-primary rounded-xl p-4 text-center cursor-pointer transition-colors bg-slate-50/40 dark:bg-slate-900/40 relative">
              <input
                type="file"
                accept=".xlsx,.xls"
                required
                onChange={handleFileChange}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
              <div className="flex flex-col items-center justify-center">
                <FileSpreadsheet size={28} className="text-primary mb-1" />
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {file ? file.name : "Click to browse or drop target spreadsheet here"}
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                  {file ? `${(file.size / 1024).toFixed(1)} KB` : "Supports XLSX, XLS"}
                </span>
              </div>
            </div>
          </div>

          {/* Overrides */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Month / Period
              </label>
              <input
                type="text"
                value={monthYear}
                onChange={(e) => setMonthYear(e.target.value)}
                placeholder="e.g. OCT-2026"
                className="w-full h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 uppercase focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Days
              </label>
              <input
                type="number"
                value={targetDays}
                onChange={(e) =>
                  setTargetDays(e.target.value === "" ? "" : Number(e.target.value))
                }
                placeholder={`e.g. ${getDaysInMonth(monthYear || selectedMonth)}`}
                className="w-full h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Period Label
              </label>
              <input
                type="text"
                value={periodName}
                onChange={(e) => setPeriodName(e.target.value)}
                placeholder="e.g. 1st OCT - 15th NOV"
                className="w-full h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Progress Bar */}
          {progress > 0 && progress < 100 && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>Uploading and saving targets...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Sheet Preview Table */}
          {previewRows.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Sheet Data Preview ({previewRows.length} sample rows)
                </span>
                <span className="text-[10px] text-emerald-600 font-bold">
                  ✓ Format Verified
                </span>
              </div>
              <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-lg text-[11px]">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 sticky top-0 font-bold text-slate-700">
                    <tr>
                      <th className="py-1 px-2">Sr.</th>
                      <th className="py-1 px-2">Branch Code</th>
                      <th className="py-1 px-2">Store Name</th>
                      <th className="py-1 px-2">Region</th>
                      <th className="py-1 px-2 text-right">Target</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRows.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="py-1 px-2 text-slate-400">{r.srNo}</td>
                        <td className="py-1 px-2 font-bold text-slate-700">
                          {r.branchCode}
                        </td>
                        <td className="py-1 px-2 text-slate-900">{r.storeName}</td>
                        <td className="py-1 px-2 text-slate-500">{r.region}</td>
                        <td className="py-1 px-2 text-right font-bold text-emerald-700">
                          {formatINR(r.target)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!file || isLoading || isParsingExcel}
              className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-primary hover:bg-primary-hover disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
            >
              {isLoading ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>Saving to DB...</span>
                </>
              ) : (
                <>
                  <Upload size={13} />
                  <span>Save Bulk Targets to DB</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
