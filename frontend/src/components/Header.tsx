import { useEffect, useRef, useState } from "react";
import {
  Menu,
  SlidersHorizontal,
  LogOut,
  Sun,
  Moon,
  Database,
  Settings,
  Users,
  UserCheck,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";

interface HeaderProps {
  onOpenMobileMenu: () => void;
  title: string;
  activeFiltersCount: number;
  onOpenFilters: () => void;
  onClearFilters: () => void;
  hideFiltersButton?: boolean;
}

export default function Header({
  onOpenMobileMenu,
  title,
  activeFiltersCount,
  onOpenFilters,
  onClearFilters,
  hideFiltersButton = false,
}: HeaderProps) {
  const navigate = useNavigate();
  const { isDark, setThemeMode } = useTheme();
  const { user, logout, getRoleMeta } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const initials = (user?.name || "User")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "U";
  const roleMeta = getRoleMeta(user?.role);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const toggleDarkMode = () => {
    setThemeMode(isDark ? "light" : "dark");
  };

  const currentDate = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <header className="h-11 shrink-0 flex items-center justify-between px-3 lg:px-4 bg-white/80 dark:bg-[#070a13]/85 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 relative z-30 shadow-[0_1px_3px_rgba(0,0,0,0.02)] transition-colors duration-200">
      {/* Left: Mobile Toggle + Title + Status */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden h-8 w-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 cursor-pointer transition-colors"
        >
          <Menu size={16} />
        </button>

        <div className="flex items-center gap-2.5">
          <span className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">
            {title}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/50 text-[9px] font-bold text-emerald-700 dark:text-emerald-400 leading-none shadow-3xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_6px_#10b981]" />
            <Database size={9} />
            <span>MSSQL Live</span>
          </span>
        </div>
      </div>

      {/* Right: Actions, Date, Dark Mode, Filters & Profile */}
      <div className="flex items-center gap-2">
        {/* Date Display */}
        <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100/70 dark:bg-slate-800/40 text-[10px] font-bold text-slate-600 dark:text-slate-400 border border-slate-200/60 dark:border-slate-750">
          <span>{currentDate}</span>
        </div>

        {/* Dark/Light Mode Switcher */}
        <button
          onClick={toggleDarkMode}
          className="h-8 w-8 rounded-lg border border-slate-200/80 dark:border-slate-750 bg-white dark:bg-[#121b2d] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-amber-400 flex items-center justify-center cursor-pointer transition-all hover:scale-105 shadow-3xs"
          title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          {isDark ? (
            <Sun
              size={14}
              className="stroke-[2.2] text-amber-400 animate-spin-slow"
            />
          ) : (
            <Moon size={14} className="stroke-[2.2] text-indigo-600" />
          )}
        </button>

        {/* Settings Shortcut Button */}
        <button
          onClick={() => navigate("/settings")}
          className="h-8 w-8 rounded-lg border border-slate-200/80 dark:border-slate-750 bg-white dark:bg-[#121b2d] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-all hover:scale-105 shadow-3xs"
          title="Typography & App Settings"
        >
          <Settings size={14} className="stroke-[2.2]" />
        </button>

        {/* Global Filters Toggle button */}
        {!hideFiltersButton && (
          <>
            <button
              onClick={onOpenFilters}
              className={`flex items-center gap-1.5 h-8 px-3 rounded-lg text-[10px] font-black uppercase tracking-wider border transition-all duration-200 shadow-3xs cursor-pointer ${
                activeFiltersCount > 0
                  ? "bg-primary hover:bg-primary-hover text-white border-transparent shadow-sm"
                  : "bg-white dark:bg-[#121b2d] text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <SlidersHorizontal
                size={11}
                className={
                  activeFiltersCount > 0
                    ? "text-white"
                    : "text-slate-500 dark:text-slate-400"
                }
              />
              <span>Filters</span>
              {activeFiltersCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[9px] font-extrabold text-primary shadow-3xs">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            {activeFiltersCount > 0 && (
              <button
                onClick={onClearFilters}
                className="text-[9px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 hover:text-rose-500 hover:underline transition-colors hidden md:inline cursor-pointer px-1"
              >
                Clear Filters
              </button>
            )}
          </>
        )}

        {/* Profile Avatar with dropdown */}
        <div
          ref={profileRef}
          onMouseEnter={() => setProfileOpen(true)}
          onMouseLeave={() => setProfileOpen(false)}
          className="relative"
        >
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            className="h-8 w-8 rounded-full bg-primary text-white font-black text-xs flex items-center justify-center border border-white/20 dark:border-slate-700 shadow-sm cursor-pointer"
            title={user ? `${user.name} (${roleMeta.label})` : "Profile"}
          >
            {initials}
          </button>
          {profileOpen && (
            <div className="absolute right-0 top-full pt-2 z-50">
              <div
                role="menu"
                className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-2 rounded-xl shadow-xl w-52 text-[10px] font-bold text-slate-700 dark:text-slate-300"
              >
                <div className="px-2 py-1.5 border-b border-slate-100 dark:border-slate-800 mb-1 space-y-1">
                  <span className="block font-black text-[11px] text-slate-900 dark:text-white truncate">
                    {user?.name || "Authenticated User"}
                  </span>
                  <span className="block text-[9px] text-slate-400 truncate">
                    {user?.email || "portal@m99.com"}
                  </span>
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] border text-[8.5px] font-extrabold uppercase tracking-wider ${roleMeta.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${roleMeta.dotClass}`} />
                      {roleMeta.label}
                    </span>
                  </div>
                </div>
                {user?.role === "ADMIN" && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate("/admin/users");
                    }}
                    className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-left cursor-pointer transition-colors mb-0.5"
                  >
                    <Users size={11} />
                    <span>User &amp; Role Management</span>
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate("/profile");
                  }}
                  className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-left cursor-pointer transition-colors mb-0.5"
                >
                  <UserCheck size={11} />
                  <span>My Profile &amp; Password</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate("/settings");
                  }}
                  className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-left cursor-pointer transition-colors mb-0.5"
                >
                  <Settings size={11} />
                  <span>Settings</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={async () => {
                    setProfileOpen(false);
                    await logout();
                    navigate("/", { replace: true });
                  }}
                  className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 text-left cursor-pointer transition-colors"
                >
                  <LogOut size={11} />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
