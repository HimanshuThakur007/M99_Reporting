import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from "lucide-react";
import { userManagementApi } from "../services/auth.api";
import {
  getRoleBadgeStyle,
  type AuthUser,
  type UserRole,
} from "../types/auth.types";
import { useAuth } from "../../../context/AuthContext";
import InputField from "../../../components/ui/InputField";
import InputSelect, { type OptionType } from "../../../components/ui/InputSelect";
import Button from "../../../components/ui/CustomButton";
import RoleMasterSection from "../components/RoleMasterSection";

export default function UserManagementPage() {
  const { user: currentUser, roles, getRoleMeta, refreshRoles, refreshSession } = useAuth();
  const [activeTab, setActiveTab] = useState<"users" | "roles">("users");
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<number | null>(null);

  // Create / Edit User Modal State
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<AuthUser | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showFormPassword, setShowFormPassword] = useState(false);
  const [formRole, setFormRole] = useState<UserRole>("");

  const roleOptions: OptionType[] = useMemo(
    () =>
      roles.map((r) => ({
        label: r.label,
        value: r.code,
      })),
    [roles],
  );

  // Default formRole to the last (lowest-privilege) role or first available role
  useEffect(() => {
    if (!formRole && roles.length > 0) {
      const storeDefault = roles.find((r) => r.code === "STORE_USER");
      setFormRole(storeDefault ? storeDefault.code : roles[0].code);
    }
  }, [roles, formRole]);

  const showSuccess = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await userManagementApi.listUsers({
        search: search.trim() || undefined,
        role: roleFilter,
      });
      setUsers(res.data || []);
    } catch (err: any) {
      setError(err?.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    refreshRoles();
    fetchUsers();
  }, [refreshRoles, fetchUsers]);

  const handleRoleChange = async (targetUser: AuthUser, nextRole: UserRole) => {
    if (!nextRole || targetUser.role === nextRole) return;
    setBusyUserId(targetUser.id);
    setError(null);
    try {
      const res = await userManagementApi.updateUser(targetUser.id, {
        role: nextRole,
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? res.data : u)),
      );
      showSuccess(
        `Updated ${targetUser.name}'s role to ${getRoleMeta(nextRole).label}`,
      );
    } catch (err: any) {
      setError(err?.message || "Failed to update role");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleActive = async (targetUser: AuthUser) => {
    setBusyUserId(targetUser.id);
    setError(null);
    try {
      const res = await userManagementApi.updateUser(targetUser.id, {
        isActive: !targetUser.isActive,
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? res.data : u)),
      );
      showSuccess(
        `${targetUser.name} ${res.data.isActive ? "activated" : "deactivated"}`,
      );
    } catch (err: any) {
      setError(err?.message || "Failed to update user status");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (targetUser: AuthUser) => {
    if (
      !window.confirm(`Delete user ${targetUser.name} (${targetUser.email})?`)
    ) {
      return;
    }
    setBusyUserId(targetUser.id);
    setError(null);
    try {
      await userManagementApi.deleteUser(targetUser.id);
      setUsers((prev) => prev.filter((u) => u.id !== targetUser.id));
      showSuccess(`Removed ${targetUser.name}`);
    } catch (err: any) {
      setError(err?.message || "Failed to delete user");
    } finally {
      setBusyUserId(null);
    }
  };

  const openCreateUserModal = () => {
    const storeDefault = roles.find((r) => r.code === "STORE_USER");
    setEditingUser(null);
    setFormName("");
    setFormEmail("");
    setFormPassword("");
    setShowCurrentPassword(false);
    setShowFormPassword(false);
    setFormRole(storeDefault ? storeDefault.code : roles[0]?.code || "");
    setFormError(null);
    setShowUserModal(true);
  };

  const openEditUserModal = (targetUser: AuthUser) => {
    setEditingUser(targetUser);
    setFormName(targetUser.name);
    setFormEmail(targetUser.email);
    setFormPassword("");
    setShowCurrentPassword(false);
    setShowFormPassword(false);
    setFormRole(targetUser.role);
    setFormError(null);
    setShowUserModal(true);
  };

  const handleSaveUser = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!formRole) {
      setFormError("Please select a role");
      return;
    }
    setFormError(null);
    setSavingUser(true);
    try {
      if (editingUser) {
        const payload: Parameters<typeof userManagementApi.updateUser>[1] = {
          name: formName.trim(),
          email: formEmail.trim(),
        };
        if (currentUser?.id !== editingUser.id && formRole !== editingUser.role) {
          payload.role = formRole;
        }
        if (formPassword.trim()) {
          payload.password = formPassword.trim();
        }
        const res = await userManagementApi.updateUser(editingUser.id, payload);
        setUsers((prev) =>
          prev.map((u) => (u.id === editingUser.id ? res.data : u)),
        );
        if (currentUser?.id === editingUser.id) {
          await refreshSession();
        }
        setShowUserModal(false);
        showSuccess(`Updated ${res.data.name}`);
      } else {
        const res = await userManagementApi.createUser({
          name: formName.trim(),
          email: formEmail.trim(),
          password: formPassword,
          role: formRole,
        });
        setUsers((prev) => [res.data, ...prev]);
        setShowUserModal(false);
        showSuccess(
          `Created ${res.data.name} (${getRoleMeta(res.data.role).label})`,
        );
      }
    } catch (err: any) {
      setFormError(
        err?.message ||
          (editingUser ? "Failed to update user" : "Failed to create user"),
      );
    } finally {
      setSavingUser(false);
    }
  };

  const roleCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of roles) {
      counts[r.code] = users.filter((u) => u.role === r.code).length;
    }
    return counts;
  }, [roles, users]);

  const selectedModalRoleOption =
    roleOptions.find((opt) => opt.value === formRole) ?? null;

  return (
    <div className="p-4 lg:p-5 space-y-4 max-w-[1400px] mx-auto">
      {/* Top Header Banner */}
      <div className="rounded-[5px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] overflow-hidden shadow-xs">
        <div className="h-[3px] bg-gradient-to-r from-[#0d6b8b] via-[#feed00] to-[#0d6b8b]" />
        <div className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-[4px] bg-[#0d6b8b]/10 border border-[#0d6b8b]/20 text-[#0d6b8b] dark:text-sky-300 flex items-center justify-center shrink-0">
              <Shield size={20} />
            </div>
            <div>
              <h1 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                User &amp; Role Access Control
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage Market99 portal operators and assign dynamic RBAC roles.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Tab Switcher */}
            <div className="inline-flex p-0.5 rounded-[4px] bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setActiveTab("users")}
                className={`h-7 px-3 rounded-[3px] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  activeTab === "users"
                    ? "bg-white dark:bg-[#0b1120] text-[#0d6b8b] dark:text-sky-300 shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <Users size={13} />
                <span>Users</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("roles")}
                className={`h-7 px-3 rounded-[3px] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  activeTab === "roles"
                    ? "bg-white dark:bg-[#0b1120] text-[#0d6b8b] dark:text-sky-300 shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <KeyRound size={13} />
                <span>Role Master</span>
              </button>
            </div>

            {activeTab === "users" && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    refreshRoles();
                    fetchUsers();
                  }}
                  className="h-8 px-3 rounded-[4px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
                  <span>Refresh</span>
                </button>
                <Button
                  type="button"
                  size="sm"
                  onClick={openCreateUserModal}
                  className="h-8 px-3 rounded-[4px] bg-[#0d6b8b] hover:bg-[#084e66] text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>Add User</span>
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {activeTab === "roles" ? (
        <RoleMasterSection />
      ) : (
        <>

      {/* Dynamic Role Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {roles.map((roleDef) => {
          const style = getRoleBadgeStyle(roleDef.badgeTone);
          const isSelected = roleFilter === roleDef.code;
          return (
            <button
              key={roleDef.code}
              type="button"
              onClick={() =>
                setRoleFilter((prev) =>
                  prev === roleDef.code ? "ALL" : roleDef.code,
                )
              }
              className={`text-left rounded-[5px] border p-3 transition-all cursor-pointer ${
                isSelected
                  ? "border-[#0d6b8b] bg-[#0d6b8b]/5 dark:bg-sky-500/10 ring-1 ring-[#0d6b8b]/30"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[3px] border text-[10px] font-extrabold uppercase tracking-wider ${style.badgeClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${style.dotClass}`} />
                  {roleDef.label}
                </span>
                <span className="text-lg font-black text-slate-900 dark:text-white">
                  {roleCounts[roleDef.code] ?? 0}
                </span>
              </div>
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                {roleDef.description || roleDef.code}
              </p>
            </button>
          );
        })}
      </div>

      {/* Feedback Banners */}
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

      {/* Search & Table Card */}
      <div className="rounded-[5px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] overflow-hidden shadow-xs">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-sm">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 rounded-[4px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d6b8b]"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Users size={13} />
              <span>{users.length} users</span>
            </span>
            {roleFilter !== "ALL" && (
              <button
                type="button"
                onClick={() => setRoleFilter("ALL")}
                className="text-[11px] font-bold text-[#0d6b8b] dark:text-sky-300 hover:underline cursor-pointer"
              >
                Clear role filter
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Operator</th>
                <th className="py-2.5 px-3 w-52">Role</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Last Sign-In</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    <Loader2 size={20} className="animate-spin mx-auto mb-2" />
                    <span>Loading portal users...</span>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  const isBusy = busyUserId === u.id;
                  const selectedRoleOpt =
                    roleOptions.find((opt) => opt.value === u.role) ?? {
                      label: getRoleMeta(u.role).label,
                      value: u.role,
                    };
                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-full bg-[#0d6b8b]/12 text-[#0d6b8b] dark:text-sky-300 font-black text-[11px] flex items-center justify-center shrink-0">
                            {u.name
                              .split(" ")
                              .slice(0, 2)
                              .map((p) => p[0]?.toUpperCase())
                              .join("")}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <span>{u.name}</span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded bg-[#feed00]/25 text-amber-800 dark:text-[#feed00] text-[9px] font-extrabold uppercase">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {u.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-3">
                        <InputSelect<OptionType, false>
                          isMulti={false}
                          isSearchable={false}
                          isClearable={false}
                          isDisabled={isSelf || isBusy}
                          options={roleOptions}
                          value={selectedRoleOpt}
                          onChange={(opt) => {
                            if (opt) {
                              handleRoleChange(u, String(opt.value));
                            }
                          }}
                          menuPortalTarget={
                            typeof document !== "undefined"
                              ? document.body
                              : undefined
                          }
                          styles={{
                            menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                          }}
                          className="min-w-[170px]"
                        />
                      </td>

                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            u.isActive
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : "bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              u.isActive ? "bg-emerald-500" : "bg-slate-400"
                            }`}
                          />
                          {u.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 text-[11px] text-slate-500 dark:text-slate-400">
                        {u.lastLoginAt
                          ? new Date(u.lastLoginAt).toLocaleString()
                          : "Never"}
                      </td>

                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openEditUserModal(u)}
                            title="Edit User"
                            className="h-7 w-7 rounded-[4px] border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            disabled={isSelf || isBusy}
                            onClick={() => handleToggleActive(u)}
                            title={u.isActive ? "Deactivate User" : "Activate User"}
                            className="h-7 w-7 rounded-[4px] border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                          >
                            {u.isActive ? (
                              <UserX size={13} />
                            ) : (
                              <UserCheck size={13} />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf || isBusy}
                            onClick={() => handleDeleteUser(u)}
                            title="Delete User"
                            className="h-7 w-7 rounded-[4px] border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:border-rose-300 flex items-center justify-center text-rose-600 disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 size={13} />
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

      {/* Create / Edit User Modal */}
      {showUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-[6px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] shadow-2xl overflow-hidden">
            <div className="h-[3px] bg-gradient-to-r from-[#0d6b8b] via-[#feed00] to-[#0d6b8b]" />
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                {editingUser ? (
                  <Pencil size={16} className="text-[#0d6b8b] dark:text-sky-300" />
                ) : (
                  <UserPlus size={16} className="text-[#0d6b8b] dark:text-sky-300" />
                )}
                <h2 className="text-sm font-black text-slate-900 dark:text-white">
                  {editingUser
                    ? `Modify User: ${editingUser.name}`
                    : "Create Portal User"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowUserModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-5 space-y-3.5">
              {formError && (
                <div className="flex items-center gap-2 rounded-[4px] border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  <AlertCircle size={14} />
                  <span>{formError}</span>
                </div>
              )}

              <InputField
                label="Full Name"
                placeholder="e.g. Priya Verma"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                required
              />

              <InputField
                type="email"
                label="Work Email"
                placeholder="priya@m99.com"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                required
              />

              {editingUser && (
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Current Password
                  </label>
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-100">
                    <span className="flex items-center gap-2 font-mono truncate pr-2">
                      <Lock size={14} className="text-slate-400 shrink-0" />
                      {showCurrentPassword ? (
                        editingUser.password?.startsWith("$2") ? (
                          <span className="text-xs font-sans text-amber-600 dark:text-amber-400">
                            Legacy encrypted — reset below or log in once to convert
                          </span>
                        ) : (
                          <span>{editingUser.password || "Not set"}</span>
                        )
                      ) : (
                        <span className="tracking-widest text-slate-500">
                          ••••••••••••
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword((prev) => !prev)}
                      aria-label={
                        showCurrentPassword
                          ? "Hide current password"
                          : "Show current password"
                      }
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0 transition-colors"
                    >
                      {showCurrentPassword ? (
                        <EyeOff size={16} />
                      ) : (
                        <Eye size={16} />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div className="relative">
                <InputField
                  type={showFormPassword ? "text" : "password"}
                  label={editingUser ? "Reset Password (Optional)" : "Initial Password"}
                  placeholder={
                    editingUser
                      ? "Leave blank to keep current password"
                      : "Minimum 6 characters"
                  }
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  className="pr-10"
                  required={!editingUser}
                />
                <button
                  type="button"
                  onClick={() => setShowFormPassword((prev) => !prev)}
                  aria-label={showFormPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-[31px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer transition-colors"
                >
                  {showFormPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              <InputSelect<OptionType, false>
                label="Assigned Role"
                isMulti={false}
                isSearchable={false}
                isClearable={false}
                isDisabled={Boolean(
                  editingUser && currentUser?.id === editingUser.id,
                )}
                options={roleOptions}
                value={selectedModalRoleOption}
                onChange={(opt) => {
                  if (opt) setFormRole(String(opt.value));
                }}
                menuPortalTarget={
                  typeof document !== "undefined" ? document.body : undefined
                }
                styles={{
                  menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                }}
              />

              <div className="pt-2 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowUserModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingUser}
                  className="bg-[#0d6b8b] hover:bg-[#084e66] text-white"
                >
                  {savingUser
                    ? "Saving..."
                    : editingUser
                      ? "Save Changes"
                      : "Create User"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
