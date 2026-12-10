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
          currentParams.get("tab") ||
          (base === "/stock" ? "ledger" : "department");
        return itemTab === currentTab;
      }
    }
    return false;
  };

  const isActive = isPathActive(item.path);
  const isAnySubActive =
    item.subItems?.some((sub) => isPathActive(sub.path)) || false;

  const [isOpen, setIsOpen] = useState(isAnySubActive);

  useEffect(() => {
    if (isAnySubActive) {
      setIsOpen(true);
    }
  }, [isAnySubActive]);

  // 1. COLLAPSED ICON RAIL MODE (Matches ERP screenshot)
  if (isCollapsed) {
    const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);
    const targetPath = item.subItems?.[0]?.path || item.path;

    return (
      <div className="relative group flex justify-center">
        <Link
          to={targetPath}
          title={item.title}
          className={`relative h-9 w-full flex items-center justify-center transition-colors ${
            isActive || isAnySubActive
              ? "bg-[#0d6b8b] text-white"
              : "text-slate-300 hover:text-white hover:bg-white/10"
          }`}
        >
          <Icon size={16} />
        </Link>

        {/* Hover Flyout Menu */}
        <div className="absolute left-full top-0 z-50 pointer-events-none group-hover:pointer-events-auto opacity-0 group-hover:opacity-100 transition-opacity duration-150 min-w-[210px] bg-[#163344] dark:bg-[#0f172a] border border-white/15 shadow-xl p-1.5 space-y-0.5">
          <div className="flex items-center gap-2 px-2 py-1 border-b border-white/10 mb-1">
            <Icon size={13} className="text-sky-300 shrink-0" />
            <span className="text-[11px] font-bold text-white">
              {item.title}
            </span>
          </div>

          {hasSubItems ? (
            <div className="space-y-0.5">
              {item.subItems!.map((sub, idx) => {
                const isSubActive = isPathActive(sub.path);
                return (
                  <Link
                    key={idx}
                    to={sub.path}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded text-[11px] font-medium transition-colors ${
                      isSubActive
                        ? "bg-[#0d6b8b] text-white font-semibold"
                        : "text-slate-200 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <span>{sub.title}</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <Link
              to={item.path}
              className="block px-2.5 py-1 text-[10.5px] text-slate-300 hover:text-white"
            >
              Open {item.title}
            </Link>
          )}
        </div>
      </div>
    );
  }

  // 2. EXPANDED MODE (Accordion Sub-Items)
  if (item.subItems && item.subItems.length > 0) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          title={item.tooltip || item.title}
          className={`w-full flex items-center justify-between px-3 py-2 text-[11.5px] font-semibold transition-colors cursor-pointer ${
            isAnySubActive
              ? "bg-[#0d6b8b] text-white"
              : "text-slate-200 hover:text-white hover:bg-white/10"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0 pr-1">
            <Icon size={14} className="shrink-0" />
            <span className="truncate">{item.title}</span>
          </div>

          <ChevronDown
            size={13}
            className={`shrink-0 transition-transform ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {isOpen && (
          <div className="bg-[#0e222e]/60 py-0.5">
            {item.subItems.map((sub, idx) => {
              const isSubActive = isPathActive(sub.path);
              return (
                <Link
                  key={idx}
                  to={sub.path}
                  title={sub.tooltip || sub.title}
                  className={`flex items-center justify-between pl-8 pr-3 py-1.5 text-[11px] transition-colors ${
                    isSubActive
                      ? "bg-[#0d6b8b]/80 text-white font-semibold"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <span className="truncate">{sub.title}</span>
                  {isSubActive && <ChevronRight size={11} className="shrink-0" />}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // 3. EXPANDED MODE (Standard Flat Item)
  return (
    <Link
      to={item.path}
      title={item.tooltip || item.title}
      className={`flex items-center gap-2.5 px-3 py-2 text-[11.5px] font-semibold transition-colors ${
        isActive
          ? "bg-[#0d6b8b] text-white"
          : "text-slate-200 hover:text-white hover:bg-white/10"
      }`}
    >
      <Icon size={14} className="shrink-0" />
      <span className="truncate">{item.title}</span>
    </Link>
  );
};

export default SidebarItem;
