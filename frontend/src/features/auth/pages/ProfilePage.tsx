import { useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { authApi } from "../services/auth.api";
import { ROUTES } from "../../../app/routes/routePaths";

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getPasswordStrength(password: string): {
  score: number;
  label: string;
  barClass: string;
  textClass: string;
} {
  if (!password) {
    return {
      score: 0,
      label: "Enter password",
      barClass: "bg-slate-200 dark:bg-slate-700",
      textClass: "text-slate-400",
    };
  }
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) {
    return {
      score: 1,
      label: "Weak",
      barClass: "bg-rose-500",
      textClass: "text-rose-600 dark:text-rose-400",
    };
  }
  if (score === 2) {
    return {
      score: 2,
      label: "Fair",
      barClass: "bg-amber-500",
      textClass: "text-amber-600 dark:text-amber-400",
    };
  }
  if (score === 3) {
    return {
      score: 3,
      label: "Good",
      barClass: "bg-[#0d6b8b]",
      textClass: "text-[#0d6b8b] dark:text-sky-400",
    };
  }
  return {
    score: 4,
    label: "Strong",
    barClass: "bg-emerald-500",
    textClass: "text-emerald-600 dark:text-emerald-400",
  };
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user, permissions, getRoleMeta, logout } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const roleMeta = getRoleMeta(user?.role);

  const initials = useMemo(() => {
    return (
      (user?.name || "User")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join("") || "U"
    );
  }, [user?.name]);

  const strength = useMemo(() => getPasswordStrength(newPassword), [newPassword]);
  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;
  const passwordsMismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!currentPassword.trim()) {
      setErrorMsg("Please enter your current password.");
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMsg("New password must be different from your current password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("New password and confirmation do not match.");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await authApi.changePassword({
        currentPassword,
        newPassword,
      });
      if (!res.success) {
        setErrorMsg(res.message || "Failed to update password.");
        return;
      }
      setSuccessMsg(res.message || "Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to update password. Please verify your current password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const permissionSummary =
    user?.role === "ADMIN" || permissions.includes("*")
      ? "Full Administrative Access"
      : `${permissions.length} assigned module${permissions.length === 1 ? "" : "s"}`;

  return (
    <div className="flex-1 overflow-y-auto bg-[#f1f5f9] dark:bg-[#070a13] p-3 sm:p-4">
      <div className="mx-auto max-w-5xl space-y-3">
        {/* Top Enterprise Identity Banner */}
        <div className="rounded-[6px] border border-slate-300 dark:border-slate-800 bg-white dark:bg-[#0b1120] shadow-xs overflow-hidden">
          <div className="h-[3px] bg-gradient-to-r from-[#0d6b8b] via-[#feed00] to-[#084e66]" />
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="h-14 w-14 shrink-0 rounded-[6px] bg-gradient-to-br from-[#0d6b8b] to-[#084e66] text-white font-black text-lg flex items-center justify-center shadow-sm border border-white/15">
                {initials}
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                    {user?.name || "Portal User"}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] border text-[9.5px] font-extrabold uppercase tracking-wider ${roleMeta.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${roleMeta.dotClass}`} />
                    {roleMeta.label}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] border text-[9.5px] font-bold uppercase tracking-wider ${
                      user?.isActive !== false
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                        : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        user?.isActive !== false ? "bg-emerald-500" : "bg-rose-500"
                      }`}
                    />
                    {user?.isActive !== false ? "Active Account" : "Inactive"}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {user?.email || "—"}
                  {roleMeta.description ? ` • ${roleMeta.description}` : ""}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate(ROUTES.LOGIN, { replace: true });
                }}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[4px] border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-bold transition-colors cursor-pointer"
              >
                <LogOut size={13} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>

        {/* Main 2-Column Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Left: Account & Access Overview */}
          <div className="lg:col-span-5 rounded-[6px] border border-slate-300 dark:border-slate-800 bg-white dark:bg-[#0b1120] shadow-xs flex flex-col">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <div className="p-1 rounded-[3px] bg-[#0d6b8b]/10 text-[#0d6b8b] dark:text-sky-400">
                <UserIcon size={14} />
              </div>
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                  Account Information
                </h2>
              </div>
            </div>

            <div className="p-4 divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              <div className="py-2.5 first:pt-0 flex items-start justify-between gap-3">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-medium">
                  <UserIcon size={13} className="text-slate-400 shrink-0" />
                  Full Name
                </span>
                <span className="font-bold text-slate-900 dark:text-white text-right">
                  {user?.name || "—"}
                </span>
              </div>

              <div className="py-2.5 flex items-start justify-between gap-3">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-medium">
                  <Mail size={13} className="text-slate-400 shrink-0" />
                  Email / Username
                </span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 text-right break-all">
                  {user?.email || "—"}
                </span>
              </div>

              <div className="py-2.5 flex items-start justify-between gap-3">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-medium">
                  <ShieldCheck size={13} className="text-slate-400 shrink-0" />
                  Access Scope
                </span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 text-right">
                  {permissionSummary}
                </span>
              </div>

              <div className="py-2.5 flex items-start justify-between gap-3">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-medium">
                  <Building2 size={13} className="text-slate-400 shrink-0" />
                  Assigned Branch
                </span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 text-right">
                  {user?.branchCode ? `Branch ${user.branchCode}` : "All Branches"}
                </span>
              </div>

              <div className="py-2.5 flex items-start justify-between gap-3">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-medium">
                  <Clock size={13} className="text-slate-400 shrink-0" />
                  Last Sign-In
                </span>
                <span className="font-medium text-slate-700 dark:text-slate-300 text-right">
                  {formatDateTime(user?.lastLoginAt)}
                </span>
              </div>

              <div className="py-2.5 last:pb-0 flex items-start justify-between gap-3">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-medium">
                  <Calendar size={13} className="text-slate-400 shrink-0" />
                  Account Created
                </span>
                <span className="font-medium text-slate-700 dark:text-slate-300 text-right">
                  {formatDateTime(user?.createdAt)}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Change Password Card */}
          <div className="lg:col-span-7 rounded-[6px] border border-slate-300 dark:border-slate-800 bg-white dark:bg-[#0b1120] shadow-xs flex flex-col">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="p-1 rounded-[3px] bg-[#0d6b8b]/10 text-[#0d6b8b] dark:text-sky-400">
                  <KeyRound size={14} />
                </div>
                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                    Security &amp; Password Update
                  </h2>
                </div>
              </div>
              <span className="text-[10px] font-semibold text-slate-400">
                Min. 6 characters
              </span>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
              {errorMsg && (
                <div className="flex items-start gap-2 rounded-[4px] border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="flex items-start gap-2 rounded-[4px] border border-emerald-300 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Current Password */}
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-current-password"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  Current Password
                </label>
                <div className="relative">
                  <Lock
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    id="profile-current-password"
                    type={showCurrent ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="Enter your current password"
                    className="w-full h-9 pl-9 pr-9 rounded-[4px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070a13] text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0d6b8b] focus:ring-1 focus:ring-[#0d6b8b]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((v) => !v)}
                    aria-label={showCurrent ? "Hide current password" : "Show current password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showCurrent ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              {/* New Password */}
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-new-password"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  New Password
                </label>
                <div className="relative">
                  <KeyRound
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    id="profile-new-password"
                    type={showNew ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Enter a new password (min 6 characters)"
                    className="w-full h-9 pl-9 pr-9 rounded-[4px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070a13] text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0d6b8b] focus:ring-1 focus:ring-[#0d6b8b]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? "Hide new password" : "Show new password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showNew ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>

                {/* Strength Bar */}
                <div className="pt-1 space-y-1">
                  <div className="grid grid-cols-4 gap-1">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`h-1 rounded-full transition-colors ${
                          strength.score >= step
                            ? strength.barClass
                            : "bg-slate-200 dark:bg-slate-800"
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-slate-400">
                      Use a mix of letters, numbers &amp; symbols
                    </span>
                    <span className={`font-bold ${strength.textClass}`}>
                      {strength.label}
                    </span>
                  </div>
                </div>
              </div>

              {/* Confirm New Password */}
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-confirm-password"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  Confirm New Password
                </label>
                <div className="relative">
                  <CheckCircle2
                    size={14}
                    className={`absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                      passwordsMatch
                        ? "text-emerald-500"
                        : passwordsMismatch
                        ? "text-rose-500"
                        : "text-slate-400"
                    }`}
                  />
                  <input
                    id="profile-confirm-password"
                    type={showConfirm ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Re-enter your new password"
                    className={`w-full h-9 pl-9 pr-9 rounded-[4px] border bg-white dark:bg-[#070a13] text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 ${
                      passwordsMismatch
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500"
                        : "border-slate-300 dark:border-slate-700 focus:border-[#0d6b8b] focus:ring-[#0d6b8b]"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showConfirm ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                {passwordsMismatch && (
                  <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                    Passwords do not match
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentPassword("");
                    setNewPassword("");
                    setConfirmPassword("");
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  disabled={isSubmitting}
                  className="h-9 px-3.5 rounded-[4px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070a13] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  Clear
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-[4px] bg-[#0d6b8b] hover:bg-[#084e66] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  <KeyRound size={13} />
                  <span>{isSubmitting ? "Updating Password..." : "Update Password"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
