import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Search, ShieldCheck, X } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import {
  fetchOracleItemMasterColumnAccess,
  saveOracleItemMasterColumnAccess,
} from "../services/oracleItemMasterApi";
import type { OracleItemMasterColumnAccessConfig } from "../types/oracleItemMaster.types";

export interface OracleColumnOption {
  field: string;
  headerName: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  columns: OracleColumnOption[];
  onSaved?: () => void;
}

export default function OracleColumnAccessModal({
  isOpen,
  onClose,
  columns,
  onSaved,
}: Props) {
  const { roles } = useAuth();
  const [config, setConfig] = useState<OracleItemMasterColumnAccessConfig>({
    defaultNonAdminColumns: null,
    roleColumns: {},
  });
  const [selectedRole, setSelectedRole] = useState<string>("DEFAULT_NON_ADMIN");
  const [selectedFields, setSelectedFields] = useState<Set<string>>(new Set());
  const [isUnrestricted, setIsUnrestricted] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const nonAdminRoles = useMemo(
    () => roles.filter((r) => String(r.code).toUpperCase() !== "ADMIN"),
    [roles]
  );

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setSuccessMsg("");
    setIsLoading(true);
    fetchOracleItemMasterColumnAccess()
      .then((res) => {
        if (res.config) {
          setConfig(res.config);
        }
      })
      .catch((err: any) => {
        setError(err?.message || "Failed to load column access settings.");
      })
      .finally(() => setIsLoading(false));
  }, [isOpen]);

  // Sync local checkboxes whenever selectedRole or loaded config changes
  useEffect(() => {
    const roleCols =
      selectedRole === "DEFAULT_NON_ADMIN"
        ? config.defaultNonAdminColumns
        : config.roleColumns[selectedRole] ?? null;

    if (roleCols === null || roleCols === undefined) {
      setIsUnrestricted(true);
      setSelectedFields(new Set(columns.map((c) => c.field)));
    } else {
      setIsUnrestricted(false);
      setSelectedFields(new Set(roleCols));
    }
  }, [selectedRole, config, columns]);

  const filteredColumns = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return columns;
    const normalizedQ = q.replace(/_/g, "");
    return columns.filter((c) => {
      const snakeField = c.field.replace(/([A-Z])/g, "_$1").toLowerCase();
      return (
        c.headerName.toLowerCase().includes(q) ||
        c.field.toLowerCase().includes(q) ||
        snakeField.includes(q) ||
        c.field.toLowerCase().includes(normalizedQ)
      );
    });
  }, [columns, searchTerm]);

  const toggleField = (field: string) => {
    setIsUnrestricted(false);
    setSelectedFields((prev) => {
      const next = new Set(prev);
      if (next.has(field)) next.delete(field);
      else next.add(field);
      return next;
    });
  };

  const handleSelectAll = () => {
    setIsUnrestricted(false);
    setSelectedFields(new Set(columns.map((c) => c.field)));
  };

  const handleClearAll = () => {
    setIsUnrestricted(false);
    setSelectedFields(new Set());
  };

  const handleResetUnrestricted = () => {
    setIsUnrestricted(true);
    setSelectedFields(new Set(columns.map((c) => c.field)));
  };

  const handleSave = async () => {
    setError("");
    setSuccessMsg("");
    if (!isUnrestricted && selectedFields.size === 0) {
      setError("Select at least 1 column or choose 'All Columns (Unrestricted)'.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = isUnrestricted ? null : Array.from(selectedFields);
      const res = await saveOracleItemMasterColumnAccess(selectedRole, payload);
      setConfig(res.config);
      setSuccessMsg("Column access saved.");
      if (onSaved) onSaved();
    } catch (err: any) {
      setError(err?.message || "Failed to save column access.");
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-primary" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Oracle Item Master — Column Access Control
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Admin always sees all columns. Restrict which columns non-admin roles can view & export.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Role Selector + Quick Actions */}
        <div className="shrink-0 px-5 py-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5 bg-white dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Target Role
              </label>
              <select
                value={selectedRole}
                onChange={(e) => {
                  setSelectedRole(e.target.value);
                  setSuccessMsg("");
                  setError("");
                }}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold"
              >
                <option value="DEFAULT_NON_ADMIN">
                  All Non-Admin Users (Default)
                </option>
                {nonAdminRoles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.label} ({r.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 min-w-[180px]">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Find Column
              </label>
              <div className="relative">
                <Search
                  size={13}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter column list..."
                  className="w-full h-8 pl-8 pr-3 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded bg-primary/10 text-primary dark:bg-primary/25 dark:text-sky-300 font-bold">
                {isUnrestricted
                  ? `Unrestricted (All ${columns.length} columns)`
                  : `${selectedFields.size} of ${columns.length} columns selected`}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleResetUnrestricted}
                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer"
              >
                All (Unrestricted)
              </button>
              <button
                type="button"
                onClick={handleSelectAll}
                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="px-2 py-1 rounded border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
        </div>

        {/* Column Checklist */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 bg-slate-50/50 dark:bg-[#070a13]">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-slate-400 gap-2 text-xs">
              <Loader2 size={16} className="animate-spin" />
              <span>Loading column permissions...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {filteredColumns.map((col) => {
                const checked = isUnrestricted || selectedFields.has(col.field);
                return (
                  <button
                    key={col.field}
                    type="button"
                    onClick={() => toggleField(col.field)}
                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md border text-left transition-colors cursor-pointer ${
                      checked
                        ? "bg-white dark:bg-slate-800/90 border-primary/40 text-slate-800 dark:text-slate-100"
                        : "bg-slate-100/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? "bg-primary border-primary text-white"
                          : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                      }`}
                    >
                      {checked && <Check size={11} strokeWidth={3} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">
                        {col.headerName}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 truncate">
                        {col.field}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
          <div className="text-xs">
            {error && (
              <span className="text-rose-600 dark:text-rose-400 font-medium">
                {error}
              </span>
            )}
            {successMsg && (
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                {successMsg}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || isLoading}
              className="h-8 px-4 rounded-md bg-primary text-white text-xs font-bold hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isSaving && <Loader2 size={12} className="animate-spin" />}
              <span>Save Access</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
