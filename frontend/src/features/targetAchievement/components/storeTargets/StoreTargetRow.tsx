import React from "react";
import { Edit2, Trash2 } from "lucide-react";
import type { StoreTargetRecord } from "../../types/targetAchievement.types";
import { formatINR } from "../../utils/formatters";

interface StoreTargetRowProps {
  item: StoreTargetRecord;
  index: number;
  onEdit: (item: StoreTargetRecord) => void;
  onDelete: (id: number, name: string) => void;
}

/**
 * Pure Memoized Row to prevent entire table re-renders on unrelated parent state changes
 */
export const StoreTargetRow: React.FC<StoreTargetRowProps> = React.memo(
  ({ item, index, onEdit, onDelete }) => {
    return (
      <tr className="hover:bg-accent/5 dark:hover:bg-slate-800/60 transition-colors group">
        <td className="py-2 px-3 text-center text-slate-500 dark:text-slate-400 font-semibold border-r border-slate-100 dark:border-slate-800">
          {item.srNo || index + 1}
        </td>
        <td className="py-2 px-3 text-center font-bold text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/40">
          {item.branchCode}
        </td>
        <td className="py-2 px-4 font-bold text-slate-900 dark:text-white border-r border-slate-100 dark:border-slate-800">
          {item.storeName}
        </td>
        <td className="py-2 px-3 font-semibold text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800 uppercase">
          {item.region || "-"}
        </td>
        <td className="py-2 px-4 text-right font-extrabold text-slate-900 dark:text-orange-200 bg-[#FCE4D6]/40 dark:bg-orange-950/20 border-r border-slate-100 dark:border-slate-800">
          {formatINR(item.target)}
        </td>
        <td className="py-2 px-4 text-right font-extrabold text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20 border-r border-slate-100 dark:border-slate-800">
          {formatINR(item.net_amount ?? item.netAmount ?? item.achievement ?? 0)}
        </td>
        <td className="py-2 px-3 text-center font-bold text-slate-800 dark:text-slate-100 border-r border-slate-100 dark:border-slate-800">
          {(() => {
            const ach = Number(
              item.net_amount ?? item.netAmount ?? item.achievement ?? 0
            );
            const pct = item.target > 0 ? (ach / item.target) * 100 : 0;
            return `${pct.toFixed(1)}%`;
          })()}
        </td>
        <td
          className={`py-2 px-4 text-right font-black border-r border-slate-100 dark:border-slate-800 ${
            (() => {
              const b =
                Number(
                  item.net_amount ?? item.netAmount ?? item.achievement ?? 0
                ) - item.target;
              return b < 0
                ? "text-rose-700 dark:text-rose-400"
                : b > 0
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-slate-800 dark:text-slate-200";
            })()
          }`}
        >
          {(() => {
            const b =
              Number(
                item.net_amount ?? item.netAmount ?? item.achievement ?? 0
              ) - item.target;
            if (b > 0) return `+${formatINR(b)}`;
            if (b < 0) return `-${formatINR(Math.abs(b))}`;
            return formatINR(0);
          })()}
        </td>
        <td className="py-2 px-3 text-center">
          <div className="flex items-center justify-center gap-1 opacity-80 group-hover:opacity-100">
            <button
              onClick={() => onEdit(item)}
              title="Edit Target"
              className="p-1 rounded text-slate-500 hover:text-primary hover:bg-accent/10 dark:hover:bg-slate-800 cursor-pointer transition-colors"
            >
              <Edit2 size={13} />
            </button>
            <button
              onClick={() => onDelete(item.id, item.storeName)}
              title="Delete Target"
              className="p-1 rounded text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </td>
      </tr>
    );
  }
);

StoreTargetRow.displayName = "StoreTargetRow";
