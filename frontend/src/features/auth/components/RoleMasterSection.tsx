import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import { roleMasterApi } from "../services/auth.api";
import {
  getRoleBadgeStyle,
  type PermissionCatalogItem,
  type RoleDefinition,
} from "../types/auth.types";
import { useAuth } from "../../../context/AuthContext";
import InputField from "../../../components/ui/InputField";
import InputSelect, { type OptionType } from "../../../components/ui/InputSelect";
import Button from "../../../components/ui/CustomButton";

const BADGE_TONE_OPTIONS: OptionType[] = [
  { label: "Market99 Teal", value: "teal" },
  { label: "Crimson Rose", value: "rose" },
  { label: "Royal Indigo", value: "indigo" },
  { label: "Emerald Green", value: "emerald" },
  { label: "Warm Amber", value: "amber" },
];

export default function RoleMasterSection() {
  const { refreshRoles, refreshSession } = useAuth();
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [permissionsCatalog, setPermissionsCatalog] = useState<
    PermissionCatalogItem[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Create/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleDefinition | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [description, setDescription] = useState("");
  const [badgeTone, setBadgeTone] = useState("teal");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([
    "/dashboard",
    "/settings",
  ]);

  const showSuccess = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rolesRes, permsRes] = await Promise.all([
        roleMasterApi.listRoles(),
        roleMasterApi.listPermissions(),
      ]);
      setRoles(rolesRes.data || []);
      setPermissionsCatalog(permsRes.data || []);
    } catch (err: any) {
      setError(err?.message || "Failed to load Role Master");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const groupedPermissions = useMemo(() => {
    const groups: Record<string, PermissionCatalogItem[]> = {};
    for (const item of permissionsCatalog) {
      if (!groups[item.group]) groups[item.group] = [];
      groups[item.group].push(item);
    }
    return groups;
  }, [permissionsCatalog]);

  const openCreateModal = () => {
    setEditingRole(null);
    setCode("");
    setLabel("");
    setDescription("");
    setBadgeTone("teal");
    setSelectedPermissions(["/dashboard", "/settings"]);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (role: RoleDefinition) => {
    const validKeys = new Set(permissionsCatalog.map((p) => p.key));
    setEditingRole(role);
    setCode(role.code);
    setLabel(role.label);
    setDescription(role.description || "");
    setBadgeTone(role.badgeTone || "teal");
    setSelectedPermissions(
      role.permissions.filter((p) => validKeys.has(p)),
    );
    setFormError(null);
    setModalOpen(true);
  };

  const togglePermission = (key: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const toggleGroupPermissions = (items: PermissionCatalogItem[]) => {
    const groupKeys = items.map((i) => i.key);
    const allSelected = groupKeys.every((k) => selectedPermissions.includes(k));
    if (allSelected) {
      setSelectedPermissions((prev) =>
        prev.filter((k) => !groupKeys.includes(k)),
      );
    } else {
      setSelectedPermissions((prev) =>
        Array.from(new Set([...prev, ...groupKeys])),
      );
    }
  };

  const selectAllPermissions = () => {
    setSelectedPermissions(permissionsCatalog.map((p) => p.key));
  };

  const clearAllPermissions = () => {
    setSelectedPermissions([]);
  };

  const handleLabelChange = (val: string) => {
    setLabel(val);
    if (!editingRole) {
      setCode(
        val
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, "_")
          .replace(/^_|_$/g, ""),
      );
    }
  };

  const handleSaveRole = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (selectedPermissions.length === 0) {
      setFormError("Select at least one permission for this role.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      if (editingRole) {
        await roleMasterApi.updateRole(editingRole.id, {
          label: label.trim(),
          description: description.trim() || null,
          permissions: selectedPermissions,
          badgeTone,
        });
        showSuccess(`Updated role "${label.trim()}"`);
      } else {
        await roleMasterApi.createRole({
          code: code.trim(),
          label: label.trim(),
          description: description.trim() || null,
          permissions: selectedPermissions,
          badgeTone,
        });
        showSuccess(`Created role "${label.trim()}"`);
      }
      setModalOpen(false);
      await Promise.all([fetchData(), refreshRoles(), refreshSession()]);
    } catch (err: any) {
      setFormError(err?.message || "Failed to save role");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRole = async (role: RoleDefinition) => {
    if (!window.confirm(`Delete role "${role.label}" (${role.code})?`)) {
      return;
    }
    setError(null);
    try {
      await roleMasterApi.deleteRole(role.id);
      showSuccess(`Deleted role "${role.label}"`);
      await Promise.all([fetchData(), refreshRoles()]);
    } catch (err: any) {
      setError(err?.message || "Failed to delete role");
    }
  };

  const selectedToneOption =
    BADGE_TONE_OPTIONS.find((opt) => opt.value === badgeTone) ??
    BADGE_TONE_OPTIONS[0];

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-[5px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] p-3.5">
        <div>
          <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <KeyRound size={15} className="text-[#0d6b8b] dark:text-sky-300" />
            <span>Role Master ({roles.length})</span>
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Create custom roles and configure module-level permissions dynamically.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchData}
            className="h-8 px-3 rounded-[4px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
          <Button
            type="button"
            size="sm"
            onClick={openCreateModal}
            className="h-8 px-3 rounded-[4px] bg-[#0d6b8b] hover:bg-[#084e66] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus size={14} />
            <span>Create Role</span>
          </Button>
        </div>
      </div>

      {/* Feedback */}
      {toast && (
        <div className="flex items-center gap-2 rounded-[4px] border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 size={15} />
          <span>{toast}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-[4px] border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      )}

      {/* Roles Table */}
      <div className="rounded-[5px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-3">Code</th>
                <th className="py-2.5 px-3">Permissions</th>
                <th className="py-2.5 px-3">Users</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    <span>Loading roles...</span>
                  </td>
                </tr>
              ) : roles.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    No roles defined.
                  </td>
                </tr>
              ) : (
                roles.map((r) => {
                  const style = getRoleBadgeStyle(r.badgeTone);
                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[3px] border text-[10px] font-extrabold uppercase tracking-wider ${style.badgeClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${style.dotClass}`}
                            />
                            {r.label}
                          </span>
                          {r.isSystem && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[9px] font-bold uppercase">
                              System
                            </span>
                          )}
                        </div>
                        {r.description && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-md">
                            {r.description}
                          </p>
                        )}
                      </td>

                      <td className="py-3 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {r.code}
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1 max-w-md">
                          {r.permissions.slice(0, 5).map((perm) => (
                            <span
                              key={perm}
                              className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-[10px] font-medium"
                            >
                              {perm}
                            </span>
                          ))}
                          {r.permissions.length > 5 && (
                            <span className="px-1.5 py-0.5 rounded bg-[#0d6b8b]/10 text-[#0d6b8b] dark:text-sky-300 text-[10px] font-bold">
                              +{r.permissions.length - 5} more
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 font-bold text-slate-700 dark:text-slate-200">
                        {r.userCount ?? 0}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(r)}
                            title="Edit Role"
                            className="h-7 w-7 rounded-[4px] border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            disabled={r.isSystem || (r.userCount ?? 0) > 0}
                            onClick={() => handleDeleteRole(r)}
                            title={
                              r.isSystem
                                ? "System roles cannot be deleted"
                                : (r.userCount ?? 0) > 0
                                  ? "Reassign users before deleting"
                                  : "Delete Role"
                            }
                            className="h-7 w-7 rounded-[4px] border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:border-rose-300 flex items-center justify-center text-rose-600 disabled:opacity-35 cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Role Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl rounded-[6px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="h-[3px] bg-gradient-to-r from-[#0d6b8b] via-[#feed00] to-[#0d6b8b] shrink-0" />
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-2">
                <Shield size={16} className="text-[#0d6b8b] dark:text-sky-300" />
                <h2 className="text-sm font-black text-slate-900 dark:text-white">
                  {editingRole ? `Edit Role: ${editingRole.label}` : "Create New Role"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={handleSaveRole}
              className="p-5 space-y-3.5 overflow-y-auto"
            >
              {formError && (
                <div className="flex items-center gap-2 rounded-[4px] border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  <AlertCircle size={14} />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField
                  label="Role Name"
                  placeholder="e.g. Merchandise Lead"
                  value={label}
                  onChange={(e) => handleLabelChange(e.target.value)}
                  required
                />
                <InputField
                  label="Role Code"
                  placeholder="e.g. MERCHANDISE_LEAD"
                  value={code}
                  onChange={(e) =>
                    setCode(
                      e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9_]/g, "_"),
                    )
                  }
                  disabled={Boolean(editingRole)}
                  required
                />
              </div>

              <InputField
                label="Description"
                placeholder="Brief summary of responsibilities"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />

              <InputSelect<OptionType, false>
                label="Badge Color"
                isMulti={false}
                isSearchable={false}
                isClearable={false}
                options={BADGE_TONE_OPTIONS}
                value={selectedToneOption}
                onChange={(opt) => {
                  if (opt) setBadgeTone(String(opt.value));
                }}
                menuPortalTarget={
                  typeof document !== "undefined" ? document.body : undefined
                }
                styles={{
                  menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                }}
              />

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Navigation &amp; Module Permissions{" "}
                    <span className="text-[#0d6b8b] dark:text-sky-300 font-extrabold">
                      ({selectedPermissions.length}/{permissionsCatalog.length})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={selectAllPermissions}
                      className="text-[#0d6b8b] dark:text-sky-300 hover:underline cursor-pointer"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <button
                      type="button"
                      onClick={clearAllPermissions}
                      className="text-slate-500 hover:text-rose-500 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-3 bg-slate-50/50 dark:bg-slate-900/40 max-h-72 overflow-y-auto">
                  {Object.entries(groupedPermissions).map(([group, items]) => {
                    const allGroupSelected = items.every((i) =>
                      selectedPermissions.includes(i.key),
                    );
                    return (
                      <div key={group} className="space-y-1.5 pb-2 border-b last:border-b-0 border-slate-200/60 dark:border-slate-800/60">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0d6b8b] dark:text-sky-300">
                            {group}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleGroupPermissions(items)}
                            className="text-[10px] font-bold text-slate-500 dark:text-slate-400 hover:text-[#0d6b8b] dark:hover:text-sky-300 cursor-pointer"
                          >
                            {allGroupSelected ? "Uncheck group" : "Select group"}
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {items.map((perm) => {
                            const checked = selectedPermissions.includes(perm.key);
                            return (
                              <label
                                key={perm.key}
                                className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer select-none py-0.5"
                                title={perm.reportName ? `${perm.label} — ${perm.reportName} (${perm.key})` : perm.key}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePermission(perm.key)}
                                  className="mt-0.5 rounded border-slate-300 text-[#0d6b8b] focus:ring-[#0d6b8b] shrink-0"
                                />
                                <div className="min-w-0 flex-1 leading-tight">
                                  <div className="font-medium truncate">{perm.label}</div>
                                  {perm.reportName && (
                                    <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                                      {perm.reportName}
                                    </div>
                                  )}
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={saving}
                  className="bg-[#0d6b8b] hover:bg-[#084e66] text-white"
                >
                  {saving
                    ? "Saving..."
                    : editingRole
                      ? "Save Changes"
                      : "Create Role"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
