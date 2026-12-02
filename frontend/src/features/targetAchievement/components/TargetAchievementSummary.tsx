import { useState, useMemo, useCallback } from "react";
import {
  Loader2,
  FileSpreadsheet,
  Edit3,
  Target,
  Calendar,
  Check,
  AlertCircle,
} from "lucide-react";
import type { useTargetAchievementSummary } from "../hooks/useTargetAchievementSummary";
import Button from "../../../components/ui/CustomButton";
import { triggerExcelExport } from "../../../utils/exportHelper";
import SpreadsheetTable from "../../../components/SpreadsheetTable/SpreadsheetTable";
import type { ColumnDef } from "../../../components/SpreadsheetTable/SpreadsheetTable";

interface Props {
  reportsState: ReturnType<typeof useTargetAchievementSummary>;
}

export default function TargetAchievementSummary({ reportsState }: Props) {
  const {
    rowData,
    targetConfig,
    summaryData,
    selectedMonth,
    setSelectedMonth,
    isLoadingGrid,
    errorMessage,
    saveTargetConfig,
  } = reportsState;

  const [isEditingConfig, setIsEditingConfig] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  // Local configuration form state
  const [formDate, setFormDate] = useState("");
  const [formTotalTarget, setFormTotalTarget] = useState(0);
  const [formTotalDays, setFormTotalDays] = useState(0);
  const [formNoOfDaysGone, setFormNoOfDaysGone] = useState(0);
  const [formContributions, setFormContributions] = useState<{
    [dept: string]: number;
  }>({});
  const [saveStatus, setSaveStatus] = useState<{
    type: "success" | "error" | null;
    message: string;
  }>({ type: null, message: "" });

  const openConfigModal = () => {
    setFormDate(targetConfig.date || new Date().toISOString().split("T")[0]);
    setFormTotalTarget(targetConfig.totalTarget || 309600000);
    setFormTotalDays(targetConfig.totalDays || 31);
    setFormNoOfDaysGone(targetConfig.noOfDaysGone || 6);

    const contribMap: { [dept: string]: number } = {};
    rowData.forEach((row) => {
      contribMap[row.department] = row.contributionPercent;
    });
    setFormContributions(contribMap);
    setSaveStatus({ type: null, message: "" });
    setIsEditingConfig(true);
  };

  const handleContribChange = (deptName: string, value: string) => {
    const valNum = parseFloat(value) || 0;
    setFormContributions((prev) => ({
      ...prev,
      [deptName]: valNum,
    }));
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveStatus({ type: null, message: "" });

    const sum = Object.values(formContributions).reduce((acc, c) => acc + c, 0);
    if (Math.abs(sum - 100) > 0.05) {
      setSaveStatus({
        type: "error",
        message: `Contribution percentages must sum to 100% (Current sum: ${sum.toFixed(2)}%)`,
      });
      return;
    }

    const payloadDeptTargets = rowData.map((row) => ({
      department: row.department,
      contributionPercent:
        formContributions[row.department] !== undefined
          ? formContributions[row.department]
          : row.contributionPercent,
      ttlQty: row.ttlQty,
      ttlValue: row.ttlValue,
    }));

    const result = await saveTargetConfig({
      date: formDate,
      totalTarget: formTotalTarget,
      totalDays: formTotalDays,
      noOfDaysGone: formNoOfDaysGone,
      departmentTargets: payloadDeptTargets,
    });

    if (result.success) {
      setSaveStatus({
        type: "success",
        message: "Target configuration saved successfully!",
      });
      setTimeout(() => {
        setIsEditingConfig(false);
      }, 1200);
    } else {
      setSaveStatus({
        type: "error",
        message: result.message || "Failed to save configuration.",
      });
    }
  };

  const handleExport = () => {
    const filters = {
      monthYear: selectedMonth,
    };
    triggerExcelExport("target-achievement", filters);
  };

  const formatCurrency = (val: number) => {
    if (val === null || val === undefined) return "-";
    return `₹${Math.round(val).toLocaleString()}`;
  };

  // Reusable Column Groups Config
  const columnGroups = useMemo(
    () => [
      {
        headerName: `DATE: ${targetConfig.date || "-"}`,
        colSpan: 5,
        borderRight: true,
      },
      {
        headerName: `TARGET VS ACHIEVEMENT ${selectedMonth ? selectedMonth.toUpperCase() : ""}`,
        colSpan: 6,
        borderRight: true,
      },
      {
        headerName: "PROJECTION",
        colSpan: 2,
        bgClass: "bg-[#8EA9DB]",
      },
    ],
    [targetConfig.date, selectedMonth],
  );

  // Reusable Columns Config
  const columns: ColumnDef[] = useMemo(
    (): ColumnDef[] => [
      {
        headerName: "S.No.",
        width: "50px",
        align: "center" as const,
      },
      {
        headerName: "Image",
        width: "90px",
        align: "center" as const,
        valueFormatter: (_val: any, row: any) =>
          row?.department === "TOTAL" ? (
            ""
          ) : (
            <img
              src="/alienware-ac16250-laptop-c-15000ff105-bl.png"
              alt="logo"
              className="h-16 w-16 object-contain mx-auto cursor-zoom-in hover:scale-105 transition-transform"
              onClick={() => setZoomedImage("/alienware-ac16250-laptop-c-15000ff105-bl.png")}
            />
          ),
      },
      {
        field: "department",
        headerName: "Department",
        width: "220px",
        align: "left" as const,
      },
      {
        field: "contributionPercent",
        headerName: "Target Cont. %",
        width: "140px",
        align: "right" as const,
        valueFormatter: (val: any) => `${val.toFixed(2)}%`,
      },
      {
        field: "target",
        headerName: "Target Value",
        width: "150px",
        align: "right" as const,
        valueFormatter: (val: any) => formatCurrency(val),
        borderRight: true,
      },
      {
        field: "requiredPerDayAvg",
        headerName: "Req. Daily Avg",
        width: "150px",
        align: "right" as const,
        valueFormatter: (val: any) => formatCurrency(val),
      },
      {
        field: "ttlQty",
        headerName: "Ttl Qty",
        width: "110px",
        align: "right" as const,
        valueFormatter: (val: any) => val.toLocaleString(),
      },
      {
        field: "ttlValue",
        headerName: "Ttl Value",
        width: "150px",
        align: "right" as const,
        valueFormatter: (val: any) => formatCurrency(val),
      },
      {
        field: "tgtAchPercent",
        headerName: "Tgt Ach %",
        width: "120px",
        align: "right" as const,
        valueFormatter: (val: any) =>
          val !== null ? `${(val * 100).toFixed(2)}%` : "-",
        cellClassRules: {
          "text-emerald-700 bg-emerald-50/40": (val: any) => val >= 1.0,
          "text-amber-700 bg-amber-50/40": (val: any) => val > 0.5 && val < 1.0,
          "text-rose-700 bg-rose-50/40": (val: any) => val > 0 && val <= 0.5,
        },
      },
      {
        field: "mtdAvg",
        headerName: "MTD Avg",
        width: "130px",
        align: "right" as const,
        valueFormatter: (val: any) => formatCurrency(val),
      },
      {
        field: "bal",
        headerName: "BAL",
        width: "140px",
        align: "right" as const,
        valueFormatter: (val: any) => formatCurrency(val),
        borderRight: true,
        cellClassRules: {
          "text-emerald-700": (val: any) => val >= 0,
          "text-rose-700": (val: any) => val < 0,
        },
      },
      {
        field: "deptProjection",
        headerName: "Dept Projection",
        width: "160px",
        align: "right" as const,
        valueFormatter: (val: any) => formatCurrency(val),
        bgClass: "bg-[#EAEFF7]",
      },
      {
        field: "deptAchPercent",
        headerName: "Dept Ach %",
        width: "120px",
        align: "right" as const,
        valueFormatter: (val: any) =>
          val !== null ? `${(val * 100).toFixed(2)}%` : "-",
        bgClass: "bg-[#EAEFF7]",
        cellClassRules: {
          "text-emerald-700": (val: any) => val >= 1.0,
          "text-rose-700": (val: any) => val > 0 && val < 1.0,
        },
      },
    ],
    [],
  );

  // Memoized Pinned bottom totals row function
  const totalRow = useCallback((rows: any[]) => {
    if (rows.length === 0) return null;

    let totalCont = 0;
    let totalTarget = 0;
    let totalReqDailyAvg = 0;
    let totalQty = 0;
    let totalValue = 0;
    let totalMtdAvg = 0;
    let totalDeptProj = 0;

    rows.forEach((item) => {
      totalCont += item.contributionPercent || 0;
      totalTarget += item.target || 0;
      totalReqDailyAvg += item.requiredPerDayAvg || 0;
      totalQty += item.ttlQty || 0;
      totalValue += item.ttlValue || 0;
      totalMtdAvg += item.mtdAvg || 0;
      totalDeptProj += item.deptProjection || 0;
    });

    const totalBal = totalValue - totalTarget;
    const totalTgtAchPercent = totalTarget > 0 ? totalValue / totalTarget : 0;
    const totalDeptAchPercent =
      totalTarget > 0 ? totalDeptProj / totalTarget : 0;

    return {
      department: "TOTAL",
      contributionPercent: totalCont,
      target: totalTarget,
      requiredPerDayAvg: totalReqDailyAvg,
      ttlQty: totalQty,
      ttlValue: totalValue,
      tgtAchPercent: totalTgtAchPercent,
      mtdAvg: totalMtdAvg,
      bal: totalBal,
      deptProjection: totalDeptProj,
      deptAchPercent: totalDeptAchPercent,
    };
  }, []);

  // Combined configuration payload for rendering Box 1 and Box 2
  const tableSummaryConfig = useMemo(() => {
    if (rowData.length === 0) return undefined;
    return {
      targetConfig,
      summaryData: {
        totalTtlValue: summaryData?.ttlValue || 0,
        totalTgtAchPercent: summaryData?.achievePercent || 0,
        toBeAchiveInVal: summaryData?.toBeAchiveInVal || 0,
        toBeAchiveInPercent: summaryData?.toBeAchiveInPercent || 0,
        growthPercent: summaryData?.tgtAchInEnd || 0,
      },
    };
  }, [rowData, targetConfig, summaryData]);

  // Memoized toolbar actions to pass to the spreadsheet table on a single row
  const toolbarActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        {isLoadingGrid && (
          <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 mr-2">
            <Loader2 size={12} className="animate-spin text-blue-500" />
            <span>Loading...</span>
          </div>
        )}

        {/* Month Selector */}
        <div className="flex items-center gap-1.5 bg-white dark:bg-[#121b2d] border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-0.5 shadow-3xs">
          <Calendar size={12} className="text-slate-450 dark:text-slate-400" />
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-transparent text-[11px] font-black text-slate-600 dark:text-slate-200 focus:outline-none border-none cursor-pointer h-6"
          />
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={openConfigModal}
          className="h-7 px-2.5 text-[10px] flex items-center gap-1 border-accent/40 text-accent hover:bg-accent/10 cursor-pointer font-black shadow-3xs rounded-lg uppercase tracking-wider"
        >
          <Edit3 size={11} />
          <span>Configure</span>
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={handleExport}
          className="h-7 px-2.5 text-[10px] flex items-center gap-1 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/40 cursor-pointer font-black shadow-3xs rounded-lg uppercase tracking-wider"
          disabled={rowData.length === 0}
        >
          <FileSpreadsheet size={11} />
          <span>Export</span>
        </Button>
      </div>
    ),
    [isLoadingGrid, selectedMonth, rowData.length],
  );

  return (
    <div className="space-y-3 flex-1 min-h-0 flex flex-col overflow-hidden animate-fadeIn pb-2">
      {errorMessage && (
        <div className="rounded-xl border border-rose-100 dark:border-rose-900/60 bg-rose-50/30 dark:bg-rose-950/30 p-4 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-3 shrink-0 animate-fadeIn">
          <AlertCircle size={15} className="text-rose-600 mt-0.5 shrink-0" />
          <div>
            <p className="font-black uppercase tracking-wider text-[9.5px]">
              No Configuration Found
            </p>
            <p className="text-[11px] mt-0.5 text-slate-650 dark:text-slate-300 leading-relaxed">
              {errorMessage}
            </p>
            <p className="text-[10px] mt-2 text-slate-500 dark:text-slate-400 font-medium">
              To fix: Ingest the Target spreadsheet for this month in the
              Ingestion Engine tab.
            </p>
          </div>
        </div>
      )}

      {/* Main Grid View Container */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424] p-2.5 shadow-2xs relative flex-1 min-h-0 flex flex-col">
        <SpreadsheetTable
          companyName="Market Ninety Nine Pvt. Ltd."
          columnGroups={columnGroups}
          columns={columns}
          rowData={rowData}
          pinnedBottomRow={totalRow}
          summaryConfig={tableSummaryConfig}
          searchField="department"
          defaultPageSize={50}
          toolbarActions={toolbarActions}
          rowHeight={80}
        />
      </div>

      {/* Target configuration Editor Modal */}
      {isEditingConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white dark:bg-[#0d1424] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden animate-slideUp">
            {/* Modal Header */}
            <div className="bg-primary p-4.5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target size={16} />
                <span className="text-xs font-black uppercase tracking-widest">
                  Target Editor - {selectedMonth}
                </span>
              </div>
              <button
                onClick={() => setIsEditingConfig(false)}
                className="text-white/80 hover:text-white text-xs cursor-pointer font-black border border-white/20 hover:border-white/50 px-2.5 py-0.5 rounded transition-all"
              >
                Close
              </button>
            </div>

            {/* Modal Body / Form */}
            <form
              onSubmit={handleSaveConfig}
              className="flex-1 overflow-y-auto p-6 space-y-5"
            >
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[9px] font-black text-slate-455 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    Report Date
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    required
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-slate-800 dark:text-slate-100 text-xs font-semibold focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-primary transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-black text-slate-455 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    Total Target Value (INR)
                  </label>
                  <input
                    type="number"
                    value={formTotalTarget}
                    onChange={(e) =>
                      setFormTotalTarget(parseInt(e.target.value) || 0)
                    }
                    required
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-slate-800 dark:text-slate-100 text-xs font-semibold focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-primary transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-black text-slate-455 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    Total Days in Month
                  </label>
                  <input
                    type="number"
                    value={formTotalDays}
                    onChange={(e) =>
                      setFormTotalDays(parseInt(e.target.value) || 0)
                    }
                    required
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-slate-800 dark:text-slate-100 text-xs font-semibold focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-primary transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-black text-slate-455 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    Number of Days Gone
                  </label>
                  <input
                    type="number"
                    value={formNoOfDaysGone}
                    onChange={(e) =>
                      setFormNoOfDaysGone(parseInt(e.target.value) || 0)
                    }
                    required
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-slate-800 dark:text-slate-100 text-xs font-semibold focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-primary transition-all"
                  />
                </div>
              </div>

              {/* Department Target contributions list */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-5">
                <h5 className="text-[10px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-3">
                  Department-Wise Target Contributions (%)
                </h5>
                <div className="bg-slate-50 dark:bg-slate-900/60 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 max-h-[35vh] overflow-y-auto space-y-2">
                  {rowData.map((row) => (
                    <div
                      key={row.department}
                      className="flex items-center justify-between bg-white dark:bg-slate-850 border border-slate-150 dark:border-slate-750 rounded-xl p-2.5 hover:border-accent transition-all duration-150"
                    >
                      <span className="text-xs font-extrabold text-slate-755 dark:text-slate-200">
                        {row.department}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          step="0.01"
                          value={
                            formContributions[row.department] !== undefined
                              ? formContributions[row.department]
                              : row.contributionPercent
                          }
                          onChange={(e) =>
                            handleContribChange(row.department, e.target.value)
                          }
                          required
                          className="w-24 h-8 text-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-black focus:outline-none focus:border-primary"
                        />
                        <span className="text-xs font-black text-slate-400">
                          %
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {saveStatus.type && (
                <div
                  className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                    saveStatus.type === "success"
                      ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-100 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300"
                      : "bg-rose-50 dark:bg-rose-950/40 border-rose-100 dark:border-rose-800/60 text-rose-800 dark:text-rose-300"
                  }`}
                >
                  {saveStatus.type === "success" ? (
                    <Check
                      size={14}
                      className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                    />
                  ) : (
                    <AlertCircle
                      size={14}
                      className="mt-0.5 shrink-0 text-rose-600 dark:text-rose-400"
                    />
                  )}
                  <span className="font-semibold">{saveStatus.message}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 border-t border-slate-100 dark:border-slate-800 pt-5 mt-2">
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => setIsEditingConfig(false)}
                  className="h-10 px-5 text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="h-10 px-6 text-xs font-bold bg-primary hover:bg-primary-hover text-white uppercase tracking-wider rounded-xl cursor-pointer"
                >
                  Save Configuration
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Zoomed Image Lightbox overlay */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md cursor-zoom-out"
          onClick={() => setZoomedImage(null)}
        >
          <img
            src={zoomedImage}
            alt="zoomed product"
            className="w-full h-full object-contain select-none p-4 md:p-8"
          />
          <button
            onClick={() => setZoomedImage(null)}
            className="absolute top-6 right-6 bg-black/40 hover:bg-black/60 border border-white/20 text-white rounded-full p-3 focus:outline-none transition-all cursor-pointer"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
