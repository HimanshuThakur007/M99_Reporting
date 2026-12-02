import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { SidebarItemType } from "../types/sidebar.types";

interface Props {
  item: SidebarItemType;
  isCollapsed?: boolean;
}

const SidebarItem = ({ item, isCollapsed }: Props) => {
  const Icon = item.icon;
  const location = useLocation();

  // Check if a specific path is active
  const isPathActive = (path: string) => {
    if (location.pathname === path) {
      return true;
    }
    if (path.includes("?")) {
      const [base, query] = path.split("?");
      if (location.pathname === base) {
        const itemParams = new URLSearchParams(query);
        const currentParams = new URLSearchParams(location.search);
        const itemTab = itemParams.get("tab");
        const currentTab =
          currentParams.get("tab") || (base === "/stock" ? "ledger" : "department");
        return itemTab === currentTab;
      }
    }
    return false;
  };

  const isActive = isPathActive(item.path);
  const isAnySubActive =
    item.subItems?.some((sub) => isPathActive(sub.path)) || false;

  const [isOpen, setIsOpen] = useState(isAnySubActive);

  // Auto-expand if a subitem becomes active
  useEffect(() => {
    if (isAnySubActive) {
      setIsOpen(true);
    }
  }, [isAnySubActive]);

  // ==========================================
  // 1. COLLAPSED MODE (With Modern Hover Flyout)
  // ==========================================
  if (isCollapsed) {
    const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);
    const targetPath = item.subItems?.[0]?.path || item.path;

    return (
      <div className="relative group flex justify-center">
        <Link
          to={targetPath}
          className={`relative h-10 w-10 flex items-center justify-center rounded-xl transition-all duration-200 ${
            isActive || isAnySubActive
              ? "bg-accent text-white shadow-md shadow-accent/25 scale-105"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70"
          }`}
        >
          <Icon
            size={16}
            className={`transition-transform duration-200 group-hover:scale-110 ${
              isActive || isAnySubActive ? "text-white" : ""
            }`}
          />

          {/* Active side pill */}
          {(isActive || isAnySubActive) && (
            <span className="absolute -left-2 top-2 bottom-2 w-1 bg-accent rounded-r-full" />
          )}
        </Link>

        {/* Hover Popover / Flyout Menu */}
        <div className="absolute left-full top-0 ml-3.5 z-50 pointer-events-none group-hover:pointer-events-auto opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-200 min-w-[210px] bg-white dark:bg-[#0f172a] rounded-xl shadow-xl border border-slate-200/90 dark:border-slate-800 p-2.5 space-y-1.5 backdrop-blur-md">
          {/* Popover Header */}
          <div className="flex items-center gap-2 px-2 py-1 border-b border-slate-100 dark:border-slate-800/80 mb-1">
            <div className="p-1 rounded-md bg-accent/10 dark:bg-accent/20 text-accent">
              <Icon size={13} />
            </div>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {item.title}
            </span>
          </div>

          {/* Subitems list or quick link description */}
          {hasSubItems ? (
            <div className="space-y-0.5 pt-0.5">
              {item.subItems!.map((sub, idx) => {
                const isSubActive = isPathActive(sub.path);
                return (
                  <Link
                    key={idx}
                    to={sub.path}
                    className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-all ${
                      isSubActive
                        ? "bg-accent text-white shadow-2xs font-bold"
                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
                    }`}
                  >
                    <span>{sub.title}</span>
                    {isSubActive && (
                      <span className="h-1.5 w-1.5 rounded-full bg-white shadow-xs" />
                    )}
                  </Link>
                );
              })}
            </div>
          ) : (
            <span className="text-[10px] text-slate-400 dark:text-slate-500 px-2 block">
              Click to view {item.title}
            </span>
          )}
        </div>
      </div>
    );
  }

  // ==========================================
  // 2. EXPANDED MODE (Accordion Sub-Items)
  // ==========================================
  if (item.subItems && item.subItems.length > 0) {
    return (
      <div className="space-y-1">
        {/* Parent Header Button */}
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          title={item.tooltip || item.title}
          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 group relative border cursor-pointer ${
            isAnySubActive
              ? "bg-slate-100/80 dark:bg-slate-850/60 text-slate-900 dark:text-white border-slate-200/90 dark:border-slate-800 shadow-2xs"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/60 dark:hover:bg-slate-800/50 border-transparent"
          }`}
        >
          {/* Active indicator bar */}
          {isAnySubActive && (
            <span className="absolute left-0 top-2 bottom-2 w-1 bg-accent rounded-r-full shadow-[0_0_8px_rgba(38,71,150,0.5)]" />
          )}

          <div className="flex items-center gap-2.5 min-w-0 pr-1">
            <div
              className={`h-7 w-7 shrink-0 rounded-lg flex items-center justify-center transition-all duration-200 ${
                isAnySubActive
                  ? "bg-accent/10 dark:bg-accent/25 text-accent shadow-3xs"
                  : "bg-slate-100/70 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 group-hover:bg-slate-200/60 dark:group-hover:bg-slate-700/50"
              }`}
            >
              <Icon size={14} />
            </div>
            <span className="tracking-tight truncate">{item.title}</span>
          </div>

          <div
            className={`transition-transform duration-200 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 shrink-0 ${
              isOpen ? "rotate-180" : ""
            }`}
          >
            <ChevronDown size={13} className="stroke-[2.2]" />
          </div>
        </button>

        {/* Collapsible Sub-Items Container */}
        {isOpen && (
          <div className="ml-5 pl-3 border-l-2 border-slate-200/80 dark:border-slate-800/80 space-y-0.5 py-0.5 animate-fadeIn">
            {item.subItems.map((sub, idx) => {
              const isSubActive = isPathActive(sub.path);
              return (
                <Link
                  key={idx}
                  to={sub.path}
                  title={sub.tooltip || sub.title}
                  className={`group/sub flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-all duration-150 ${
                    isSubActive
                      ? "bg-accent/10 dark:bg-accent/20 text-accent font-semibold shadow-3xs"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800/40 font-medium"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0 pr-1">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full transition-all duration-200 ${
                        isSubActive
                          ? "bg-accent ring-2 ring-accent/30 scale-125"
                          : "bg-slate-300 dark:bg-slate-700 group-hover/sub:bg-slate-400 dark:group-hover/sub:bg-slate-500"
                      }`}
                    />
                    <span className="tracking-tight truncate">{sub.title}</span>
                  </span>
                  {isSubActive && (
                    <ChevronRight size={12} className="text-accent stroke-[2.5] shrink-0" />
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // 3. EXPANDED MODE (Standard Flat Item)
  // ==========================================
  return (
    <Link
      to={item.path}
      title={item.tooltip || item.title}
      className={`relative flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-200 group border ${
        isActive
          ? "bg-accent/10 dark:bg-accent/20 text-accent border-accent/25 dark:border-accent/30 shadow-3xs"
          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/60 dark:hover:bg-slate-800/50 border-transparent"
      }`}
    >
      {/* Active left indicator bar */}
      {isActive && (
        <span className="absolute left-0 top-2 bottom-2 w-1 bg-accent rounded-r-full shadow-[0_0_8px_rgba(38,71,150,0.5)]" />
      )}

      <div className="flex items-center gap-2.5 min-w-0 pr-1">
        <div
          className={`h-7 w-7 shrink-0 rounded-lg flex items-center justify-center transition-all duration-200 ${
            isActive
              ? "bg-accent text-white shadow-xs scale-105"
              : "bg-slate-100/70 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 group-hover:bg-slate-200/60 dark:group-hover:bg-slate-700/50"
          }`}
        >
          <Icon size={14} />
        </div>
        <span className="tracking-tight truncate">{item.title}</span>
      </div>

      {isActive && (
        <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-xs shrink-0" />
      )}
    </Link>
  );
};

export default SidebarItem;
