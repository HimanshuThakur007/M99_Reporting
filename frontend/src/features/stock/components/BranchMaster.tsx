import { useMemo } from "react";
import {
  Building2,
  CheckCircle2,
  MapPin,
  Globe,
  Search,
  RefreshCw,
  FileSpreadsheet,
  AlertCircle,
  Loader2,
} from "lucide-react";
import type { ColDef } from "ag-grid-community";
import GridTable from "../../../components/GridTable/GridTable";
import { useBranchMaster } from "../hooks/useBranchMaster";

interface Props {
  state?: ReturnType<typeof useBranchMaster>;
}

export default function BranchMaster({ state }: Props) {
  const defaultState = useBranchMaster();
  const {
    rowData,
    searchQuery,
    setSearchQuery,
    isLoading,
    errorMessage,
    summaryMetrics,
    fetchBranchMaster,
    exportToExcel,
  } = state || defaultState;

  const columnDefs: ColDef[] = useMemo(() => {
    return [
      {
        headerName: "Branch Code",
        field: "branchCode",
        pinned: "left",
        width: 125,
        minWidth: 110,
        sortable: true,
        headerClass: "bg-primary text-white font-bold text-center border-r border-slate-600",
        cellClass: "font-mono font-bold text-center text-primary dark:text-sky-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Branch Name",
        field: "branchName",
        pinned: "left",
        width: 250,
        minWidth: 200,
        sortable: true,
        headerClass: "bg-primary text-white font-bold border-r border-slate-600",
        cellClass: "font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Short Name",
        field: "shortName",
        width: 140,
        minWidth: 120,
        sortable: true,
        headerClass: "bg-primary text-white font-bold border-r border-slate-600",
        cellClass: "font-medium text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "City",
        field: "city",
        width: 140,
        minWidth: 120,
        sortable: true,
        headerClass: "bg-primary text-white font-bold border-r border-slate-600",
        cellClass: "font-semibold text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "State",
        field: "state",
        width: 150,
        minWidth: 130,
        sortable: true,
        headerClass: "bg-primary text-white font-bold border-r border-slate-600",
        cellClass: "text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "PIN Code",
        field: "pinCode",
        width: 110,
        minWidth: 100,
        sortable: true,
        headerClass: "bg-primary text-white font-bold text-center border-r border-slate-600",
        cellClass: "text-center font-mono text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Status",
        field: "userStatus",
        width: 120,
        minWidth: 105,
        sortable: true,
        headerClass: "bg-primary text-white font-bold text-center border-r border-slate-600",
        cellRenderer: (params: any) => {
          const val = params.value || "Active";
          const isActive = val.toLowerCase() === "active";
          return (
            <div className="flex items-center justify-center h-full">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  isActive
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                }`}
              >
                {val}
              </span>
            </div>
          );
        },
      },
      {
        headerName: "Store Grade",
        field: "storeGrade",
        width: 125,
        minWidth: 110,
        sortable: true,
        headerClass: "bg-primary text-white font-bold text-center border-r border-slate-600",
        cellClass: "text-center font-bold text-amber-700 dark:text-amber-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "GST Number",
        field: "gstNumber",
        width: 170,
        minWidth: 150,
        sortable: true,
        headerClass: "bg-primary text-white font-bold border-r border-slate-600",
        cellClass: "font-mono font-medium text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "GST State Code",
        field: "gstStateCode",
        width: 135,
        minWidth: 120,
        sortable: true,
        headerClass: "bg-primary text-white font-bold text-center border-r border-slate-600",
        cellClass: "text-center text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "WH Store Code",
        field: "whStoreCode",
        width: 140,
        minWidth: 125,
        sortable: true,
        headerClass: "bg-primary text-white font-bold border-r border-slate-600",
        cellClass: "text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Phone Number",
        field: "branchPhoneNumber",
        width: 150,
        minWidth: 130,
        sortable: true,
        headerClass: "bg-primary text-white font-bold border-r border-slate-600",
        cellClass: "text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Tax Region",
        field: "taxRegion",
        width: 135,
        minWidth: 120,
        sortable: true,
        headerClass: "bg-primary text-white font-bold border-r border-slate-600",
        cellClass: "text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Opening Date",
        field: "opnDate",
        width: 130,
        minWidth: 115,
        sortable: true,
        headerClass: "bg-primary text-white font-bold text-center border-r border-slate-600",
        cellClass: "text-center text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Address",
        field: "address",
        width: 320,
        minWidth: 240,
        sortable: true,
        headerClass: "bg-primary text-white font-bold",
        cellClass: "text-slate-600 dark:text-slate-300 text-xs",
      },
    ];
  }, []);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Top Toolbar matching style */}
      <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 shrink-0 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left Side: Summary Badges */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Total Branches */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-750 text-slate-600 dark:text-slate-300 shadow-3xs">
              <Building2 size={13} className="text-slate-400 shrink-0" />
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Total Branches:
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {summaryMetrics.totalBranches}
              </span>
            </div>

            {/* Active Branches */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300 shadow-3xs">
              <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
              <span className="text-[11px] font-medium text-emerald-700/80 dark:text-emerald-400">
                Active:
              </span>
              <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                {summaryMetrics.activeBranches}
              </span>
            </div>

            {/* Unique Cities */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 text-blue-800 dark:text-blue-300 shadow-3xs">
              <MapPin size={13} className="text-blue-500 shrink-0" />
              <span className="text-[11px] font-medium text-blue-700/80 dark:text-blue-400">
                Cities:
              </span>
              <span className="text-xs font-bold text-blue-900 dark:text-blue-200">
                {summaryMetrics.uniqueCities}
              </span>
            </div>

            {/* Unique States */}
            <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-purple-50/70 dark:bg-purple-950/20 border border-purple-200/80 dark:border-purple-800/40 text-purple-800 dark:text-purple-300 shadow-3xs">
              <Globe size={13} className="text-purple-500 shrink-0" />
              <span className="text-[11px] font-medium text-purple-700/80 dark:text-purple-400">
                States:
              </span>
              <span className="text-xs font-bold text-purple-900 dark:text-purple-200">
                {summaryMetrics.uniqueStates}
              </span>
            </div>
          </div>

          {/* Right Side: Quick Search + Refresh + Export */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Search Input */}
            <div className="relative flex items-center">
              <Search
                size={13}
                className="absolute left-2.5 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Branch, Code, City..."
                className="h-8 pl-8 pr-3 rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-primary shadow-3xs w-52 transition-all"
              />
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => fetchBranchMaster()}
              title="Refresh Branches"
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 shadow-3xs transition-colors cursor-pointer"
            >
              <RefreshCw
                size={13}
                className={isLoading ? "animate-spin text-primary" : ""}
              />
            </button>

            {/* Export Button */}
            <button
              type="button"
              onClick={exportToExcel}
              disabled={rowData.length === 0}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 shadow-3xs transition-colors cursor-pointer disabled:opacity-60"
            >
              <FileSpreadsheet
                size={13}
                className="text-emerald-600 dark:text-emerald-400"
              />
              <span>Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid View Container */}
      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        {errorMessage && (
          <div className="mb-3 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2 shrink-0">
            <AlertCircle size={15} />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex-1 min-h-0 bg-white dark:bg-[#0d1424] rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col overflow-hidden">
          {isLoading && rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-slate-400">
              <Loader2 size={24} className="animate-spin text-primary mb-2" />
              <p className="text-xs font-semibold">Loading Branch Master...</p>
            </div>
          ) : rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <Building2 size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Branches Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                No matching branch records found.
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0">
              <GridTable
                rowData={rowData}
                columnDefs={columnDefs}
                compact={true}
                height="100%"
                showToolbar={false}
                autoSizeColumns={false}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
