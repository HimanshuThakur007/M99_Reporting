import React from "react";
import {
  Users,
  Boxes,
  ShoppingCart,
  IndianRupee,
  TrendingUp,
  Globe2,
} from "lucide-react";
import type { SupplierPerformanceSummary } from "../types/supplierPerformance.types";
import { formatINR } from "../../targetAchievement/utils/formatters";

interface Props {
  summary: SupplierPerformanceSummary;
}

export const SupplierPerformanceSummaryCards: React.FC<Props> = ({ summary }) => {
  const activeSalePercent =
    summary.totalSaleValue > 0
      ? ((summary.activeSaleValue / summary.totalSaleValue) * 100).toFixed(1)
      : "0.0";

  const activeSkuPercent =
    summary.totalSkuCount > 0
      ? ((summary.activeSkuCount / summary.totalSkuCount) * 100).toFixed(1)
      : "0.0";

  const importSharePercent =
    summary.totalSaleValue > 0
      ? ((summary.importSaleValue / summary.totalSaleValue) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
      {/* 1. Total Suppliers */}
      <div className="flex flex-col p-3 rounded-xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 shadow-2xs hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Suppliers
          </span>
          <div className="p-1 rounded-md bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
            <Users size={13} />
          </div>
        </div>
        <div className="text-xl font-black text-slate-900 dark:text-white">
          {summary.totalSuppliers}
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 font-medium">
          <span className="text-indigo-600 dark:text-indigo-400 font-bold">
            {summary.importSuppliersCount} Import
          </span>
          <span>·</span>
          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
            {summary.localSuppliersCount} Local
          </span>
        </div>
      </div>

      {/* 2. Total SKU Count */}
      <div className="flex flex-col p-3 rounded-xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 shadow-2xs hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total SKUs
          </span>
          <div className="p-1 rounded-md bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400">
            <Boxes size={13} />
          </div>
        </div>
        <div className="text-xl font-black text-slate-900 dark:text-white">
          {summary.totalSkuCount.toLocaleString("en-IN")}
        </div>
        <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 font-medium">
          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
            {summary.activeSkuCount.toLocaleString("en-IN")} Active
          </span>
          <span>({activeSkuPercent}%)</span>
        </div>
      </div>

      {/* 3. Total Sale Qty */}
      <div className="flex flex-col p-3 rounded-xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 shadow-2xs hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Sale Quantity
          </span>
          <div className="p-1 rounded-md bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
            <ShoppingCart size={13} />
          </div>
        </div>
        <div className="text-xl font-black text-slate-900 dark:text-white">
          {Math.round(summary.totalSaleQty).toLocaleString("en-IN")}
        </div>
        <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 font-medium">
          <span className="text-amber-700 dark:text-amber-300 font-bold">
            {Math.round(summary.activeSaleQty).toLocaleString("en-IN")}
          </span>
          <span>Active Units</span>
        </div>
      </div>

      {/* 4. Total Sale Value */}
      <div className="flex flex-col p-3 rounded-xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 shadow-2xs hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Sale Value
          </span>
          <div className="p-1 rounded-md bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            <IndianRupee size={13} />
          </div>
        </div>
        <div className="text-xl font-black text-emerald-700 dark:text-emerald-300">
          {formatINR(summary.totalSaleValue)}
        </div>
        <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate">
          <span>₹{summary.totalSaleValue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</span>
        </div>
      </div>

      {/* 5. Active Sales Cont % */}
      <div className="flex flex-col p-3 rounded-xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 shadow-2xs hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Active Sale Cont %
          </span>
          <div className="p-1 rounded-md bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-400">
            <TrendingUp size={13} />
          </div>
        </div>
        <div className="text-xl font-black text-teal-700 dark:text-teal-300">
          {activeSalePercent}%
        </div>
        <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400 font-medium">
          {formatINR(summary.activeSaleValue)} from Active
        </div>
      </div>

      {/* 6. Import vs Local Sourcing Share */}
      <div className="flex flex-col p-3 rounded-xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 shadow-2xs hover:shadow-xs transition-shadow">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Sourcing Share
          </span>
          <div className="p-1 rounded-md bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
            <Globe2 size={13} />
          </div>
        </div>
        <div className="text-xl font-black text-indigo-700 dark:text-indigo-300">
          {importSharePercent}% <span className="text-xs font-semibold text-slate-400">Import</span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-medium">
          <span>Local: {(100 - Number(importSharePercent)).toFixed(1)}%</span>
          <span>{formatINR(summary.importSaleValue)}</span>
        </div>
      </div>
    </div>
  );
};
