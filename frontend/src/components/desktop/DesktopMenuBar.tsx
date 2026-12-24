import { useEffect, useRef, useState } from "react";
import {
  Menu,
  Search,
  Sun,
  Moon,
  Settings,
  LogOut,
  User,
  ChevronDown,
  SlidersHorizontal,
  Database,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "../../context/ThemeContext";
import { useDesktop, MOD_KEY } from "../../context/DesktopContext";
import { useAuth } from "../../context/AuthContext";
import M99Logo from "../../assets/images/M_LOGO.png";
import SmallLogo from "../../assets/images/logo1.png";

interface DesktopMenuBarProps {
  title: string;
  isSidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
  isDashboard: boolean;
  activeFiltersCount: number;
  onOpenFilters: () => void;
  onClearFilters: () => void;
}

export default function DesktopMenuBar({
  title,
  isSidebarCollapsed,
  onToggleSidebar,
  onOpenMobileMenu,
  isDashboard,
  activeFiltersCount,
  onOpenFilters,
  onClearFilters,
}: DesktopMenuBarProps) {
  const navigate = useNavigate();
  const { isDark, setThemeMode } = useTheme();
  const { openApp, setQuickJumpOpen } = useDesktop();
  const { user, logout, getRoleMeta } = useAuth();
  const roleMeta = getRoleMeta(user?.role);

  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const currentYear = new Date().getFullYear();

  return (
    <header className="h-12 shrink-0 flex items-center justify-between bg-[#0d6b8b] dark:bg-[#094a61] text-white select-none relative z-50 border-b border-[#084e66]">
      {/* Left: Brand Box + Toggle + Session Info + User */}
      <div className="flex items-center h-full min-w-0">
        {/* Market99 Logo Brand Box aligned with Sidebar width */}
        <button
          type="button"
          onClick={() => openApp("/dashboard")}
          className={`h-full shrink-0 flex items-center justify-center bg-[#084e66] dark:bg-[#063647] border-r border-white/10 p-0.5 cursor-pointer transition-all duration-200 overflow-hidden ${
            isSidebarCollapsed ? "w-12" : "w-12 lg:w-56"
          }`}
          title="Market99 Analytics Dashboard"
        >
          <img
            src={isSidebarCollapsed ? SmallLogo : M99Logo}
            alt="Market99 Logo"
            className={`object-contain shrink-0 rounded-[2px] ${
              isSidebarCollapsed
                ? "h-full w-full scale-125"
                : "h-full w-full scale-110"
            }`}
          />
        </button>

        {/* Desktop Sidebar Collapse Toggle */}
        <button
          type="button"
          onClick={onToggleSidebar}
          className="hidden lg:flex h-full px-3 items-center justify-center text-white/90 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
          title={isSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          <Menu size={16} />
        </button>

        {/* Mobile Sidebar Toggle */}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden h-full px-3 flex items-center justify-center text-white/90 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
          title="Open Menu"
        >
          <Menu size={16} />
        </button>

        {/* Active Session Year + User Info + Active Report Title */}
        <div className="flex items-center gap-3 px-2 text-[11.5px] min-w-0">
          <div className="hidden xl:flex items-center gap-1.5 text-white/85 font-medium whitespace-nowrap shrink-0">
            <Settings size={12} className="text-white/75" />
            <span>Session ({currentYear})</span>
          </div>

          <div ref={profileRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setProfileOpen((prev) => !prev)}
              className="flex items-center gap-1.5 text-white/90 hover:text-white font-medium px-1.5 py-1 rounded hover:bg-white/10 cursor-pointer transition-colors"
            >
              <User size={12} className="text-white/85" />
              <span className="hidden sm:inline truncate max-w-[140px]">
                {user?.name || "Portal User"}
              </span>
              <ChevronDown size={11} className="opacity-80" />
            </button>

            {profileOpen && (
              <div className="absolute left-0 top-full mt-1 w-52 rounded bg-white dark:bg-[#0f172a] border border-slate-300 dark:border-slate-700 shadow-lg py-1 z-50 text-[11px] text-slate-700 dark:text-slate-200">
                <div className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white truncate">
                    {user?.name || "Authenticated User"}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {user?.email || "Reporting Portal Session"}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] border text-[9px] font-extrabold uppercase tracking-wider ${roleMeta.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${roleMeta.dotClass}`} />
                    {roleMeta.label}
                  </span>
                </div>
                {user?.role === "ADMIN" && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      openApp("/admin/users");
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#0d6b8b] hover:text-white text-left cursor-pointer"
                  >
                    <Users size={12} />
                    <span>User &amp; Role Access</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    openApp("/profile");
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#0d6b8b] hover:text-white text-left cursor-pointer"
                >
                  <User size={12} />
                  <span>My Profile &amp; Password</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    openApp("/settings");
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#0d6b8b] hover:text-white text-left cursor-pointer"
                >
                  <Settings size={12} />
                  <span>System Settings</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setProfileOpen(false);
                    await logout();
                    navigate("/", { replace: true });
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 text-left cursor-pointer"
                >
                  <LogOut size={12} />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>

          <div className="h-4 w-[1px] bg-white/25 shrink-0" />

          {/* Active Report Header inside existing top bar */}
          <h1
            className="text-xs sm:text-[13px] font-extrabold text-white tracking-tight truncate"
            title={title}
          >
            {title}
          </h1>
        </div>
      </div>

      {/* Right: Live DB Status, Quick Jump, Filters, Theme, Settings */}
      <div className="flex items-center gap-1.5 pr-3 shrink-0">
        <span className="hidden xl:inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-black/20 text-[10px] font-semibold text-emerald-200">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <Database size={10} />
          <span>MSSQL Live</span>
        </span>

        {isDashboard && (
          <>
            <button
              type="button"
              onClick={onOpenFilters}
              className={`h-7 px-2.5 rounded text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeFiltersCount > 0
                  ? "bg-amber-500 text-white hover:bg-amber-600"
                  : "bg-white/15 hover:bg-white/25 text-white"
              }`}
            >
              <SlidersHorizontal size={12} />
              <span>Filters</span>
              {activeFiltersCount > 0 && (
                <span className="px-1 rounded-sm bg-black/25 text-[10px] font-bold">
                  {activeFiltersCount}
                </span>
              )}
            </button>
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={onClearFilters}
                className="text-[10.5px] font-semibold text-amber-200 hover:text-white hover:underline cursor-pointer px-1"
              >
                Clear
              </button>
            )}
          </>
        )}

        <button
          type="button"
          onClick={() => setQuickJumpOpen(true)}
          className="h-7 px-2.5 rounded bg-white/15 hover:bg-white/25 text-white text-[11px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
          title={`Quick Jump (${MOD_KEY}+K)`}
        >
          <Search size={12} />
          <span className="hidden sm:inline">Quick Jump</span>
          <kbd className="hidden lg:inline text-[9px] font-mono px-1 rounded bg-black/20 text-white/80">
            {MOD_KEY}+K
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => setThemeMode(isDark ? "light" : "dark")}
          className="h-7 w-7 rounded hover:bg-white/15 flex items-center justify-center text-white cursor-pointer transition-colors"
          title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          {isDark ? <Sun size={14} /> : <Moon size={14} />}
        </button>

        <button
          type="button"
          onClick={() => openApp("/settings")}
          className="h-7 w-7 rounded hover:bg-white/15 flex items-center justify-center text-white cursor-pointer transition-colors"
          title="Settings"
        >
          <Settings size={14} />
        </button>
      </div>
    </header>
  );
}
