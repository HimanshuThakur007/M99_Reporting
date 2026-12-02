import React, { useState, useEffect, useCallback } from "react";
import { Store, X, CheckCircle2, AlertCircle } from "lucide-react";
import { getDaysInMonth } from "../../hooks/useStoreTargets";
import type { StoreTargetRecord } from "../../types/targetAchievement.types";
import { formatINR } from "../../utils/formatters";

interface StoreTargetIndividualModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingTarget: StoreTargetRecord | null;
  selectedMonth: string;
  defaultPeriodName?: string;
  defaultTargetDays?: number;
  branches: Array<{ branchCode: number; branchName: string; region: string }>;
  isLoading: boolean;
  onSave: (payload: {
    monthYear: string;
    periodName?: string;
    targetDays?: number;
    branchCode: number;
    storeName: string;
    region?: string;
    target: number;
    srNo?: number;
  }) => Promise<{ success: boolean; message?: string }>;
}

export const StoreTargetIndividualModal: React.FC<
  StoreTargetIndividualModalProps
> = ({
  isOpen,
  onClose,
  editingTarget,
  selectedMonth,
  defaultPeriodName,
  defaultTargetDays,
  branches,
  isLoading,
  onSave,
}) => {
  const [monthYear, setMonthYear] = useState("");
  const [periodName, setPeriodName] = useState("");
  const [targetDays, setTargetDays] = useState<number | "">("");
  const [branchCode, setBranchCode] = useState<number | "">("");
  const [storeName, setStoreName] = useState("");
  const [region, setRegion] = useState("");
  const [target, setTarget] = useState<number | "">("");
  const [status, setStatus] = useState<{
    type: "success" | "error" | null;
    message: string;
  }>({ type: null, message: "" });

  useEffect(() => {
    console.log("branches prop:", branches);
    if (!isOpen) return;

    if (editingTarget) {
      setMonthYear(editingTarget.monthYear);
      setPeriodName(
        editingTarget.periodName || `TARGET (${editingTarget.monthYear})`,
      );
      setTargetDays(
        editingTarget.targetDays || getDaysInMonth(editingTarget.monthYear),
      );
      setBranchCode(editingTarget.branchCode);
      setStoreName(editingTarget.storeName);
      setRegion(editingTarget.region || "");
      setTarget(editingTarget.target);
    } else {
      const activeM = selectedMonth || "OCT-2026";
      setMonthYear(activeM);
      setPeriodName(defaultPeriodName || `TARGET (${activeM})`);
      setTargetDays(defaultTargetDays || getDaysInMonth(activeM));
      setBranchCode("");
      setStoreName("");
      setRegion("");
      setTarget("");
    }
    setStatus({ type: null, message: "" });
  }, [
    isOpen,
    editingTarget,
    selectedMonth,
    defaultPeriodName,
    defaultTargetDays,
  ]);

  const handleBranchCodeChange = useCallback(
    (codeVal: string) => {
      const codeNum = parseInt(codeVal, 10);
      setBranchCode(isNaN(codeNum) ? "" : codeNum);

      if (!isNaN(codeNum)) {
        const match = branches.find((b) => b.branchCode === codeNum);
        console.log("Branch match:", match);
        if (match) {
          setStoreName(match.branchName);
          setRegion(match.region);
        }
      }
    },
    [branches],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus({ type: null, message: "" });

    if (!monthYear.trim()) {
      setStatus({ type: "error", message: "Target Month/Period is required." });
      return;
    }
    if (!branchCode || Number(branchCode) <= 0) {
      setStatus({
        type: "error",
        message: "Please enter a valid Branch Code.",
      });
      return;
    }
    if (!storeName.trim()) {
      setStatus({ type: "error", message: "Store Name is required." });
      return;
    }
    if (target === "" || Number(target) <= 0) {
      setStatus({
        type: "error",
        message: "Target amount must be greater than 0.",
      });
      return;
    }

    const res = await onSave({
      monthYear: monthYear.trim().toUpperCase(),
      periodName: periodName.trim() || undefined,
      targetDays: targetDays ? Number(targetDays) : undefined,
      branchCode: Number(branchCode),
      storeName: storeName.trim(),
      region: region.trim() || undefined,
      target: Number(target),
      srNo: editingTarget?.srNo || undefined,
    });

    if (res.success) {
      setStatus({ type: "success", message: "Target saved successfully!" });
      setTimeout(() => {
        onClose();
      }, 700);
    } else {
      setStatus({
        type: "error",
        message: res.message || "Failed to save target.",
      });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#0d1424] rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 max-w-lg w-full overflow-hidden animate-scaleIn">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-2">
            <Store size={16} className="text-primary" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {editingTarget
                ? "Edit Store Target"
                : "Add Store Target (Individual)"}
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Month / Period *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. OCT-2026"
                value={monthYear}
                onChange={(e) => setMonthYear(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-850 text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-primary uppercase"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Duration (Days)
              </label>
              <input
                type="number"
                placeholder={`e.g. ${getDaysInMonth(monthYear || selectedMonth)}`}
                value={targetDays}
                onChange={(e) =>
                  setTargetDays(
                    e.target.value === "" ? "" : Number(e.target.value),
                  )
                }
                className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-850 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              Target Period Label
            </label>
            <input
              type="text"
              placeholder="e.g. 1st OCT - 15th NOV"
              value={periodName}
              onChange={(e) => setPeriodName(e.target.value)}
              className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-850 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Branch Code *
              </label>
              <input
                type="number"
                required
                placeholder="e.g. 5095"
                value={branchCode}
                onChange={(e) => handleBranchCodeChange(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-850 text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-primary"
              />
              {branches.length > 0 && (
                <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                  Enter code to auto-populate store name & region
                </p>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Region / State
              </label>
              <input
                type="text"
                placeholder="e.g. RAJSTHAN"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-850 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-primary uppercase"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              Store Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. AJMER - MITTAL MALL"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-850 text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              Target Amount (₹) *
            </label>
            <div className="relative">
              <span className="absolute left-2.5 top-2 text-xs font-bold text-slate-400 dark:text-slate-500">
                ₹
              </span>
              <input
                type="number"
                required
                min={1}
                placeholder="e.g. 3200000"
                value={target}
                onChange={(e) =>
                  setTarget(e.target.value === "" ? "" : Number(e.target.value))
                }
                className="w-full h-8 pl-6 pr-2.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-850 text-xs font-extrabold text-primary focus:outline-none focus:border-primary"
              />
            </div>
            {typeof target === "number" && target > 0 && (
              <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-1">
                Formatted: {formatINR(target)}
              </p>
            )}
          </div>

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
              disabled={isLoading}
              className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-primary hover:bg-primary-hover disabled:opacity-50 cursor-pointer"
            >
              {isLoading
                ? "Saving..."
                : editingTarget
                  ? "Update Target"
                  : "Save Target"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
