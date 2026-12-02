import React, { useMemo } from "react";
import {
  Loader2,
  Store,
  AlertCircle,
  Edit2,
  Trash2,
} from "lucide-react";
import type { ColDef, ColGroupDef } from "ag-grid-community";
import GridTable from "../../../../components/GridTable/GridTable";
import {
  getDaysInMonth,
  getPeriodStart,
  getStoreAchievement,
} from "../../hooks/useStoreTargets";
import type {
  StoreTargetRecord,
  StoreTargetSummary,
} from "../../types/targetAchievement.types";
import { formatINR } from "../../utils/formatters";

export { getPeriodStart, getStoreAchievement };

interface StoreTargetAgGridProps {
  targets: StoreTargetRecord[];
  summary: StoreTargetSummary;
  selectedMonth: string;
  isLoading: boolean;
  errorMessage: string | null;
  onOpenBulkModal: () => void;
  onEdit: (item: StoreTargetRecord) => void;
  onDelete: (id: number, name: string) => void;
}

export const StoreTargetAgGrid: React.FC<StoreTargetAgGridProps> = ({
  targets,
  summary,
  selectedMonth,
  isLoading,
  errorMessage,
  onOpenBulkModal,
  onEdit,
  onDelete,
}) => {
  // Sum targets and net amount achievements for the pinned footer
  const totalTargetSum = useMemo(() => {
    return targets.reduce((sum, t) => sum + (t.target || 0), 0);
  }, [targets]);

  const totalNetAmountSum = useMemo(() => {
    return targets.reduce(
      (sum, t) =>
        sum +
        Number(t.net_amount ?? t.netAmount ?? t.achievement ?? 0),
      0
    );
  }, [targets]);

  const totalBalanceSum = useMemo(() => {
    return totalNetAmountSum - totalTargetSum;
  }, [totalTargetSum, totalNetAmountSum]);

  const overallAchPercent = useMemo(() => {
    return totalTargetSum > 0 ? (totalNetAmountSum / totalTargetSum) * 100 : 0;
  }, [totalTargetSum, totalNetAmountSum]);

  // Two-tier grouped column definitions
  const columnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    const periodLabel = `TARGET ( ${selectedMonth || "OCT-2026"} )`;
    const daysLabel = `${summary.targetDays || getDaysInMonth(selectedMonth)} DAYS`;

    return [
      {
        headerName: periodLabel,
        headerClass:
          "bg-[#E2EFDA] dark:bg-[#152e1c] text-[#1F4E78] dark:text-emerald-300 font-black text-sm tracking-wide text-center",
        children: [
          {
            headerName: "SR. No.",
            field: "srNo",
            width: 80,
            minWidth: 70,
            sortable: true,
            cellDataType: false,
            headerClass: "bg-primary text-white font-bold text-center",
            valueGetter: (params: any) => {
              if (params.node.isRowPinned()) {
                return "";
              }
              return (
                params.data?.srNo ??
                (params.node.rowIndex != null ? params.node.rowIndex + 1 : "")
              );
            },
            cellRenderer: (params: any) => {
              if (params.node.isRowPinned()) return "";
              return params.value ?? "";
            },
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-center text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700"
                : "font-bold text-center text-slate-500 dark:text-slate-400",
          },
          {
            headerName: "BRANCH CODE",
            field: "branchCode",
            width: 125,
            minWidth: 100,
            sortable: true,
            cellDataType: false,
            headerClass: "bg-primary text-white font-bold text-center",
            valueGetter: (params: any) => {
              if (params.node.isRowPinned()) {
                return "";
              }
              return params.data?.branchCode ?? "";
            },
            cellRenderer: (params: any) => {
              if (params.node.isRowPinned()) return "";
              return params.value ?? "";
            },
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "bg-slate-100 dark:bg-slate-800"
                : "font-mono font-bold text-center text-primary dark:text-sky-400",
          },
          {
            headerName: "STORES",
            field: "storeName",
            flex: 1,
            minWidth: 220,
            sortable: true,
            headerClass: "bg-primary text-white font-bold",
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-right text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-850 pr-4"
                : "font-extrabold text-slate-850 dark:text-slate-100",
          },
          {
            headerName: "REGION",
            field: "region",
            width: 130,
            minWidth: 100,
            sortable: true,
            headerClass: "bg-primary text-white font-bold",
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "bg-slate-100 dark:bg-slate-800"
                : "font-semibold text-slate-600 dark:text-slate-300",
          },
        ],
      },
      {
        headerName: daysLabel,
        headerClass:
          "bg-[#FCE4D6] dark:bg-[#381a17] text-red-600 dark:text-rose-400 font-black text-sm text-center",
        children: [
          {
            headerName: `TARGET (${summary.periodName || "1st OCT - 15th NOV"})`,
            field: "target",
            width: 190,
            minWidth: 160,
            sortable: true,
            type: "numericColumn",
            headerClass:
              "bg-[#F4B084] dark:bg-[#80421d] text-slate-900 dark:text-amber-100 font-black text-right",
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "pinned-target-cell font-black text-right text-sm border-r border-orange-300 dark:border-orange-800"
                : "font-black text-right text-slate-900 dark:text-amber-200 bg-amber-50/40 dark:bg-amber-950/20",
            valueFormatter: (params: any) => {
              if (params.value === null || params.value === undefined)
                return "-";
              return formatINR(Number(params.value));
            },
          },
          {
            headerName: summary.periodStart
              ? `ACHIEVEMENT (${summary.periodStart} - TILL NOW)`
              : "ACHIEVEMENT",
            field: "net_amount",
            width: 195,
            minWidth: 160,
            sortable: true,
            type: "numericColumn",
            headerClass:
              "bg-emerald-600 dark:bg-emerald-800 text-white font-black text-right",
            valueGetter: (params: any) => {
              if (params.node.isRowPinned()) {
                return params.data?.net_amount ?? 0;
              }
              return (
                params.data?.net_amount ??
                params.data?.netAmount ??
                params.data?.achievement ??
                0
              );
            },
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-right text-sm text-emerald-800 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-950/50 border-r border-emerald-300 dark:border-emerald-700"
                : "font-black text-right text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20",
            valueFormatter: (params: any) => {
              if (params.value === null || params.value === undefined)
                return "-";
              return formatINR(Number(params.value));
            },
          },
          {
            headerName: "ACH %",
            field: "achPercent",
            width: 105,
            minWidth: 90,
            sortable: true,
            type: "numericColumn",
            headerClass:
              "bg-sky-600 dark:bg-sky-800 text-white font-black text-center",
            valueGetter: (params: any) => {
              if (params.node.isRowPinned()) {
                return params.data?.achPercent ?? 0;
              }
              const target = Number(params.data?.target || 0);
              const ach = Number(
                params.data?.net_amount ??
                params.data?.netAmount ??
                params.data?.achievement ??
                0
              );
              return target > 0 ? (ach / target) * 100 : 0;
            },
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "font-black text-center text-sm text-sky-800 dark:text-sky-300 bg-sky-100/70 dark:bg-sky-950/50 border-r border-sky-300 dark:border-sky-700"
                : "font-black text-center text-slate-800 dark:text-slate-100",
            valueFormatter: (params: any) => {
              const val = Number(params.value || 0);
              return `${val.toFixed(1)}%`;
            },
          },
          {
            headerName: "BALANCE",
            field: "balance",
            width: 175,
            minWidth: 140,
            sortable: true,
            type: "numericColumn",
            headerClass:
              "bg-purple-700 dark:bg-purple-900 text-white font-black text-right",
            valueGetter: (params: any) => {
              if (params.node.isRowPinned()) {
                return params.data?.balance ?? 0;
              }
              const target = Number(params.data?.target || 0);
              const ach = Number(
                params.data?.net_amount ??
                params.data?.netAmount ??
                params.data?.achievement ??
                0
              );
              return ach - target;
            },
            cellClass: (params: any) => {
              const isPinned = params.node.isRowPinned();
              if (isPinned) {
                return "font-black text-right text-sm text-purple-900 dark:text-purple-300 bg-purple-100/70 dark:bg-purple-950/50 border-r border-purple-300 dark:border-purple-700";
              }
              const num = Number(params.value || 0);
              const color =
                num < 0
                  ? "text-rose-700 dark:text-rose-400 font-bold"
                  : num > 0
                  ? "text-emerald-700 dark:text-emerald-400 font-extrabold"
                  : "text-slate-800 dark:text-slate-200 font-bold";
              return `font-black text-right ${color}`;
            },
            valueFormatter: (params: any) => {
              if (params.value === null || params.value === undefined)
                return "-";
              const num = Number(params.value);
              if (num > 0) return `+${formatINR(num)}`;
              if (num < 0) return `-${formatINR(Math.abs(num))}`;
              return formatINR(0);
            },
          },
          {
            headerName: "ACTIONS",
            field: "actions",
            width: 95,
            minWidth: 85,
            sortable: false,
            filter: false,
            suppressHeaderMenuButton: true,
            headerClass: "bg-primary text-white font-bold text-center",
            cellClass: (params: any) =>
              params.node.isRowPinned()
                ? "bg-slate-100 dark:bg-slate-800"
                : "flex items-center justify-center",
            cellRenderer: (params: any) => {
              if (params.node.isRowPinned()) return null;
              return (
                <div className="flex items-center justify-center gap-1.5 h-full">
                  <button
                    type="button"
                    onClick={() => onEdit(params.data)}
                    className="h-6 w-6 rounded-md text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors"
                    title="Edit Target"
                  >
                    <Edit2 size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onDelete(params.data.id, params.data.storeName)
                    }
                    className="h-6 w-6 rounded-md text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors"
                    title="Delete Target"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            },
          },
        ],
      },
    ];
  }, [selectedMonth, summary, onEdit, onDelete]);

  // Pinned Bottom Totals Row matching classic table layout
  const pinnedBottomRowData = useMemo(() => {
    if (targets.length === 0) return [];
    return [
      {
        srNo: "",
        branchCode: "",
        storeName: `GRAND TOTAL (${targets.length} STORES):`,
        region: "",
        target: totalTargetSum,
        net_amount: totalNetAmountSum,
        achPercent: overallAchPercent,
        balance: totalBalanceSum,
        actions: "",
      },
    ];
  }, [
    targets,
    totalTargetSum,
    totalNetAmountSum,
    overallAchPercent,
    totalBalanceSum,
  ]);

  return (
    <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
      {/* Error Banner */}
      {errorMessage && (
        <div className="mb-3 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2 shrink-0">
          <AlertCircle size={15} />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Grid Container */}
      <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col overflow-hidden">
        {isLoading && targets.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-slate-400">
            <Loader2 size={24} className="animate-spin text-primary mb-2" />
            <p className="text-xs font-semibold">
              Loading targets from database...
            </p>
          </div>
        ) : targets.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
              <Store size={22} />
            </div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-white">
              No Store Targets Found
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1 mb-4">
              No store targets found for {selectedMonth}. Upload your Excel
              target sheet in bulk.
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={onOpenBulkModal}
                className="px-3.5 py-1.5 text-xs font-bold text-white bg-primary rounded-lg hover:bg-primary-hover cursor-pointer shadow-sm"
              >
                Upload Excel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0">
            <GridTable
              rowData={targets}
              columnDefs={columnDefs}
              pinnedBottomRowData={pinnedBottomRowData}
              compact={true}
              height="100%"
              showToolbar={false}
              autoSizeColumns={true}
            />
          </div>
        )}
      </div>
    </div>
  );
};
