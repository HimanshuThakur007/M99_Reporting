import Button from "../../../components/ui/CustomButton";
import {
  FileSpreadsheet,
  Upload,
  Database,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Loader2,
  HelpCircle,
} from "lucide-react";
import type { useStockIngestion } from "../hooks/useStockIngestion";

interface Props {
  ingestionState: ReturnType<typeof useStockIngestion>;
}

export default function StockIngestion({ ingestionState }: Props) {
  const {
    activeTab,
    setActiveTab,
    fileType,
    setFileType,
    file,
    localFilePath,
    setLocalFilePath,
    clearOld,
    setClearOld,
    isIngesting,
    ingestionStatus,
    setIngestionStatus,
    handleFileChange,
    handleUploadSync,
    handleLocalSync,
  } = ingestionState;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 animate-fadeIn">
      {/* Left Column: Ingestion Forms */}
      <div className="lg:col-span-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0d1424] shadow-2xs p-5 relative overflow-hidden flex flex-col justify-between">
        <div className="absolute top-0 left-0 h-0.5 w-full bg-primary" />

        <div>
          <h3 className="text-xs font-black text-slate-800 dark:text-white mb-4 flex items-center gap-2 uppercase tracking-wider">
            <Database size={14} className="text-primary" />
            <span>Database Ingestion Deck</span>
          </h3>

          {/* Tab Selector */}
          <div className="flex border-b border-slate-100 dark:border-slate-800 mb-5 text-xs">
            <button
              onClick={() => {
                setActiveTab("upload");
                setIngestionStatus({ type: null, message: "" });
              }}
              className={`pb-2.5 text-xs font-bold border-b-2 px-3 transition-all duration-205 cursor-pointer ${
                activeTab === "upload"
                  ? "border-primary text-primary"
                  : "border-transparent text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300"
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Upload
                  size={13}
                  className={
                    activeTab === "upload" ? "text-primary" : "text-slate-400 dark:text-slate-500"
                  }
                />
                <span>Spreadsheet Upload</span>
              </span>
            </button>
            <button
              onClick={() => {
                setActiveTab("local");
                setIngestionStatus({ type: null, message: "" });
              }}
              className={`pb-2.5 text-xs font-bold border-b-2 px-3 transition-all duration-205 cursor-pointer ${
                activeTab === "local"
                  ? "border-primary text-primary"
                  : "border-transparent text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300"
              }`}
            >
              <span className="flex items-center gap-1.5">
                <FileSpreadsheet
                  size={13}
                  className={
                    activeTab === "local" ? "text-primary" : "text-slate-400 dark:text-slate-500"
                  }
                />
                <span>Server Directory File</span>
              </span>
            </button>
          </div>

          {/* Tab Contents */}
          {activeTab === "upload" ? (
            <form onSubmit={handleUploadSync} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-[9.5px] font-black uppercase tracking-wider text-slate-455 dark:text-slate-400">
                    File Ingestion Type
                  </label>
                  <select
                    value={fileType}
                    onChange={(e) => setFileType(e.target.value as "stock" | "target" | "store_target" | "monthly_sale" | "day_wise_store_sale")}
                    disabled={isIngesting}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50/50 dark:bg-slate-850 text-xs font-bold text-slate-705 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-primary"
                  >
                    <option value="stock">Stock Ledger Sheet</option>
                    <option value="monthly_sale">Monthly Sale & Opening Stock Sheet</option>
                    <option value="store_target">Store Targets (Branch Target Sheet)</option>
                    <option value="target">Target vs Achievement (Dept-wise)</option>
                    <option value="day_wise_store_sale">Day Wise Store Sale</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[9.5px] font-black uppercase tracking-wider text-slate-455 dark:text-slate-400">
                  Select Excel Spreadsheet (.xlsx, .xls)
                </label>
                <div className="flex items-center justify-center w-full">
                  <label
                    className={`flex flex-col items-center justify-center w-full h-28 border-2 border-dashed rounded-xl cursor-pointer transition-all duration-205 ${
                      file
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-slate-200 dark:border-slate-800 bg-slate-50/20 dark:bg-slate-900/40 hover:bg-slate-50/50 dark:hover:bg-slate-850/60 text-slate-450 dark:text-slate-400 focus:border-primary"
                    }`}
                  >
                    <div className="flex flex-col items-center justify-center text-center px-4">
                      {file ? (
                        <>
                          <FileSpreadsheet
                            size={24}
                            className="mb-1.5 text-primary animate-bounce"
                          />
                          <p className="text-xs font-extrabold truncate max-w-[280px]">
                            {file.name}
                          </p>
                          <span className="text-[8.5px] font-black uppercase bg-primary/10 text-primary px-2 py-0.5 rounded mt-1 shadow-3xs">
                            Spreadsheet Ready
                          </span>
                        </>
                      ) : (
                        <>
                          <Upload size={22} className="mb-1.5 text-slate-400 dark:text-slate-500" />
                          <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                            Drag and drop or click to select spreadsheet
                          </p>
                          <p className="text-[9.5px] text-slate-400 dark:text-slate-500 mt-1 leading-normal font-semibold">
                            Supports standard columns: status_date, location_id, opening_stock, sale_qty...
                          </p>
                        </>
                      )}
                    </div>
                    <input
                      id="excel-file-input"
                      type="file"
                      accept=".xlsx, .xls"
                      onChange={handleFileChange}
                      className="hidden"
                      disabled={isIngesting}
                    />
                  </label>
                </div>
              </div>

              {/* Dynamic Worksheet Selector */}
              {file && (fileType === "target" || fileType === "day_wise_store_sale") && (
                <div className="animate-fadeIn p-3.5 bg-slate-50 dark:bg-slate-850 border border-slate-200/80 dark:border-slate-750 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[9.5px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Select Worksheet from Excel
                    </label>
                    {ingestionState.isLoadingSheets && (
                      <span className="flex items-center gap-1 text-[9px] text-primary font-bold">
                        <Loader2 size={10} className="animate-spin" />
                        <span>Reading sheets...</span>
                      </span>
                    )}
                  </div>
                  {ingestionState.sheetNames.length > 0 ? (
                    <select
                      value={ingestionState.selectedSheetName}
                      onChange={(e) => ingestionState.setSelectedSheetName(e.target.value)}
                      disabled={isIngesting || ingestionState.isLoadingSheets}
                      className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 text-xs font-black text-slate-700 dark:text-slate-200 focus:outline-none focus:border-primary"
                    >
                      {ingestionState.sheetNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="text-[10.5px] text-slate-450 dark:text-slate-400 italic font-semibold">
                      {ingestionState.isLoadingSheets ? "Analyzing workbook structure..." : "No worksheets detected."}
                    </div>
                  )}
                </div>
              )}

              {(fileType === "stock" || fileType === "monthly_sale") && (
                <div className="flex items-center gap-2 py-0.5">
                  <input
                    id="clear-old-upload"
                    type="checkbox"
                    checked={clearOld}
                    onChange={(e) => setClearOld(e.target.checked)}
                    className="rounded border-slate-350 text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                    disabled={isIngesting}
                  />
                  <label
                    htmlFor="clear-old-upload"
                    className="text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer select-none leading-none"
                  >
                    Purge old database records before importing
                  </label>
                </div>
              )}

              {isIngesting && (
                <div className="space-y-1.5 p-3 rounded-xl bg-primary/10 border border-primary/20 animate-fadeIn">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                    <span className="flex items-center gap-1.5 text-[11px] text-primary">
                      <Loader2 size={13} className="animate-spin text-primary shrink-0" />
                      <span className="truncate max-w-[280px]">
                        {ingestionState.progressMessage || "Processing database stream..."}
                      </span>
                    </span>
                    <span className="text-xs font-black text-primary font-mono shrink-0">
                      {ingestionState.uploadProgress}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-200/80 dark:bg-slate-700 rounded-full h-2.5 overflow-hidden relative">
                    <div
                      className="bg-primary h-2.5 rounded-full transition-all duration-300 shadow-3xs"
                      style={{ width: `${Math.max(ingestionState.uploadProgress, 5)}%` }}
                    />
                  </div>
                </div>
              )}

              <Button
                type="submit"
                size="sm"
                className="w-full h-8 text-xs flex items-center justify-center gap-1.5 bg-primary hover:bg-primary-hover shadow-primary/20 text-white"
                disabled={!file || isIngesting}
              >
                {isIngesting ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Syncing Data Stream ({ingestionState.uploadProgress}%)...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw size={13} className="animate-spin-slow" />
                    <span>Ingest Uploaded Excel</span>
                  </>
                )}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleLocalSync} className="space-y-4">
              <div>
                <label
                  htmlFor="comp-file-path"
                  className="mb-1.5 block text-[9.5px] font-black uppercase tracking-wider text-slate-450 dark:text-slate-400"
                >
                  Full File Path on Server
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest pointer-events-none select-none">
                    Path:
                  </span>
                  <input
                    id="comp-file-path"
                    type="text"
                    placeholder="/var/www/reports/daily_stock_june.xlsx"
                    value={localFilePath}
                    onChange={(e) => setLocalFilePath(e.target.value)}
                    disabled={isIngesting}
                    required
                    className="block w-full h-9 pl-12 pr-3.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-850 text-xs font-semibold shadow-3xs transition-all focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/10 placeholder-slate-400 dark:placeholder-slate-500 text-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 py-0.5">
                <input
                  id="clear-old-local"
                  type="checkbox"
                  checked={clearOld}
                  onChange={(e) => setClearOld(e.target.checked)}
                  className="rounded border-slate-350 text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                  disabled={isIngesting}
                />
                <label
                  htmlFor="clear-old-local"
                  className="text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer select-none leading-none"
                >
                  Purge old stock database records before importing
                </label>
              </div>

              <Button
                type="submit"
                size="sm"
                className="w-full h-8 text-xs flex items-center justify-center gap-1.5 bg-primary hover:bg-primary-hover shadow-primary/20 text-white"
                disabled={!localFilePath.trim() || isIngesting}
              >
                {isIngesting ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Processing local stream...</span>
                  </>
                ) : (
                  <>
                    <Database size={13} />
                    <span>Sync Server File</span>
                  </>
                )}
              </Button>
            </form>
          )}
        </div>

        {/* Status Alerts */}
        {ingestionStatus.type && (
          <div
            className={`mt-4 rounded-xl p-3.5 flex items-start gap-3 border text-xs ${
              ingestionStatus.type === "success"
                ? "bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-100 dark:border-emerald-850 text-emerald-850 dark:text-emerald-200 shadow-3xs"
                : "bg-rose-50 dark:bg-rose-950/30 border-rose-100 dark:border-rose-850 text-rose-850 dark:text-rose-200 shadow-3xs"
            }`}
          >
            {ingestionStatus.type === "success" ? (
              <div className="p-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 border border-emerald-150 dark:border-emerald-800">
                <CheckCircle2 size={15} className="shrink-0" />
              </div>
            ) : (
              <div className="p-1 rounded-lg bg-rose-50 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 border border-rose-150 dark:border-rose-800">
                <AlertCircle size={15} className="shrink-0" />
              </div>
            )}
            <div>
              <p className="font-extrabold uppercase tracking-wide text-[10px]">
                {ingestionStatus.type === "success"
                  ? "Ingestion Completed"
                  : "Ingestion Failed"}
              </p>
              <p className="text-[11px] mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                {ingestionStatus.message}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Right Column: Tips */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424] shadow-2xs p-5 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute top-0 left-0 h-0.5 w-full bg-primary" />

        <div>
          <h3 className="text-xs font-black text-slate-800 dark:text-white mb-4 flex items-center gap-2 uppercase tracking-wider">
            <HelpCircle size={14} className="text-primary" />
            <span>Specifications & Architecture</span>
          </h3>

          <div className="space-y-3.5 text-xs text-slate-650 dark:text-slate-300">
            <div className="bg-slate-50 dark:bg-slate-850/60 rounded-xl p-3 border border-slate-100 dark:border-slate-800 flex gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
              <div>
                <h5 className="font-extrabold text-slate-750 dark:text-slate-200 uppercase text-[9px] tracking-wider">
                  Memory-Efficient Streaming
                </h5>
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 leading-normal">
                  Standard JSON-based parsing crashes on sheets with 600,000+
                  rows. Our backend streams the sheet sequentially, keeping RAM
                  usage extremely low.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-850/60 rounded-xl p-3 border border-slate-100 dark:border-slate-800 flex gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
              <div>
                <h5 className="font-extrabold text-slate-750 dark:text-slate-200 uppercase text-[9px] tracking-wider">
                  Scientific Notation Fix
                </h5>
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 leading-normal">
                  Barcodes formatted by Excel as scientific notation (e.g.
                  `8.9E+12`) are expanded back to standard integer strings
                  automatically.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-850/60 rounded-xl p-3 border border-slate-100 dark:border-slate-800 flex gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
              <div>
                <h5 className="font-extrabold text-slate-750 dark:text-slate-200 uppercase text-[9px] tracking-wider">
                  Chunked Batch Insertion
                </h5>
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 leading-normal">
                  Writes are grouped into chunks of 5,000 using
                  transaction-scoped database operations.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="text-[9.5px] text-slate-400 dark:text-slate-500 pt-3.5 border-t border-slate-100 dark:border-slate-800 mt-4 leading-normal font-semibold uppercase tracking-wider">
          Asynchronous Backend Processing Active.
        </div>
      </div>
    </div>
  );
}
