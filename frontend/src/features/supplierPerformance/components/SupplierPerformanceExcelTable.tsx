import React from "react";
import type { SupplierPerformanceRow } from "../types/supplierPerformance.types";

interface Props {
  rows: SupplierPerformanceRow[];
  totalRow: SupplierPerformanceRow;
}

export const SupplierPerformanceExcelTable: React.FC<Props> = ({
  rows,
  totalRow,
}) => {
  return (
    <div className="flex-1 w-full h-full overflow-auto bg-white dark:bg-slate-900 font-sans">
      <table className="w-full text-xs border-collapse">
        {/* Table Header with Application Default Primary Color */}
        <thead className="sticky top-0 z-20 bg-primary text-white border-b border-slate-600 shadow-3xs">
          <tr className="divide-x divide-slate-600 font-bold text-[11px]">
            <th className="py-2.5 px-3 text-center w-16">Vendor Rank</th>
            <th className="py-2.5 px-3 text-left min-w-[260px]">Supplier Name</th>
            <th className="py-2.5 px-2 text-center w-24">Import / Local</th>
            <th className="py-2.5 px-3 text-right">Active SKU Count</th>
            <th className="py-2.5 px-3 text-right">Inactive SKU Count</th>
            <th className="py-2.5 px-3 text-right max-w-[160px] whitespace-normal leading-tight">
              Other Status SKU Count ( TEMP SEASONAL, ASSETS)
            </th>
            <th className="py-2.5 px-3 text-right font-black">
              Total SKU Count
            </th>
            <th className="py-2.5 px-3 text-right">Active Sale Qty</th>
            <th className="py-2.5 px-3 text-right">Inactive Sale Qty</th>
            <th className="py-2.5 px-3 text-right">Other Status Sale Qty</th>
            <th className="py-2.5 px-3 text-right font-black">
              Total Sale Qty
            </th>
            <th className="py-2.5 px-3 text-right">Active Sale Value (₹)</th>
            <th className="py-2.5 px-3 text-right">Inactive Sale Value (₹)</th>
            <th className="py-2.5 px-3 text-right">Other Status Sale Value (₹)</th>
            <th className="py-2.5 px-3 text-right font-black">
              Total Sale Value (₹)
            </th>
          </tr>
        </thead>

        {/* Table Body */}
        <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300 font-medium">
          {rows.map((row, idx) => {
            return (
              <tr
                key={String(row.vendorRank) + idx}
                className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 divide-x divide-slate-100 dark:divide-slate-800/70 transition-colors"
              >
                <td className="py-2 px-3 text-center font-bold text-slate-600 dark:text-slate-400">
                  {row.vendorRank}
                </td>
                <td className="py-2 px-3 text-left font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[320px]">
                  {row.supplierName}
                </td>
                <td className="py-2 px-2 text-center font-medium text-xs text-slate-800 dark:text-slate-200 uppercase">
                  {row.importLocal}
                </td>
                <td className="py-2 px-3 text-right font-mono">
                  {row.activeSkuCount.toLocaleString("en-IN")}
                </td>
                <td className="py-2 px-3 text-right font-mono">
                  {row.inactiveSkuCount.toLocaleString("en-IN")}
                </td>
                <td className="py-2 px-3 text-right font-mono">
                  {row.otherStatusSkuCount > 0
                    ? row.otherStatusSkuCount.toLocaleString("en-IN")
                    : "-"}
                </td>
                <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                  {row.totalSkuCount.toLocaleString("en-IN")}
                </td>
                <td className="py-2 px-3 text-right font-mono">
                  {row.activeSaleQty.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
                <td className="py-2 px-3 text-right font-mono">
                  {row.inactiveSaleQty > 0
                    ? row.inactiveSaleQty.toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })
                    : "-"}
                </td>
                <td className="py-2 px-3 text-right font-mono">
                  {row.otherStatusSaleQty > 0
                    ? row.otherStatusSaleQty.toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })
                    : "-"}
                </td>
                <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                  {row.totalSaleQty.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
                <td className="py-2 px-3 text-right font-mono">
                  ₹
                  {row.activeSaleValue.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
                <td className="py-2 px-3 text-right font-mono">
                  {row.inactiveSaleValue > 0
                    ? `₹${row.inactiveSaleValue.toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}`
                    : "-"}
                </td>
                <td className="py-2 px-3 text-right font-mono">
                  {row.otherStatusSaleValue > 0
                    ? `₹${row.otherStatusSaleValue.toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}`
                    : "-"}
                </td>
                <td className="py-2 px-3 text-right font-mono font-black text-sky-900 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/40">
                  ₹
                  {row.totalSaleValue.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
              </tr>
            );
          })}
        </tbody>

        {/* Pinned Bottom Grand Total Row */}
        <tfoot className="sticky bottom-0 z-20 bg-white dark:bg-slate-900 border-t-2 border-b-2 border-slate-300 dark:border-slate-700 shadow-lg text-slate-950 dark:text-slate-100 font-black">
          <tr className="divide-x divide-slate-200 dark:divide-slate-800">
            <td className="py-2.5 px-3 text-center text-primary font-black">
              {totalRow.vendorRank}
            </td>
            <td className="py-2.5 px-3 text-left uppercase tracking-wide">
              {totalRow.supplierName}
            </td>
            <td className="py-2.5 px-2 text-center text-slate-400">-</td>
            <td className="py-2.5 px-3 text-right">
              {totalRow.activeSkuCount.toLocaleString("en-IN")}
            </td>
            <td className="py-2.5 px-3 text-right">
              {totalRow.inactiveSkuCount.toLocaleString("en-IN")}
            </td>
            <td className="py-2.5 px-3 text-right">
              {totalRow.otherStatusSkuCount.toLocaleString("en-IN")}
            </td>
            <td className="py-2.5 px-3 text-right">
              {totalRow.totalSkuCount.toLocaleString("en-IN")}
            </td>
            <td className="py-2.5 px-3 text-right">
              {totalRow.activeSaleQty.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </td>
            <td className="py-2.5 px-3 text-right">
              {totalRow.inactiveSaleQty.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </td>
            <td className="py-2.5 px-3 text-right">
              {totalRow.otherStatusSaleQty.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </td>
            <td className="py-2.5 px-3 text-right">
              {totalRow.totalSaleQty.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </td>
            <td className="py-2.5 px-3 text-right">
              ₹
              {totalRow.activeSaleValue.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </td>
            <td className="py-2.5 px-3 text-right">
              ₹
              {totalRow.inactiveSaleValue.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </td>
            <td className="py-2.5 px-3 text-right">
              ₹
              {totalRow.otherStatusSaleValue.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </td>
            <td className="py-2.5 px-3 text-right bg-sky-100 dark:bg-sky-950/70 text-sky-950 dark:text-sky-100">
              ₹
              {totalRow.totalSaleValue.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};
