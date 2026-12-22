import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { SidebarItemType } from "../types/sidebar.types";

interface TooltipState {
  title: string;
  description?: string;
  indexNo?: number | string;
  top: number;
  left: number;
}

function SidebarHoverTooltip({ tooltip }: { tooltip: TooltipState | null }) {
  if (!tooltip) return null;
  const showDescription =
    tooltip.description &&
    tooltip.description.trim().toLowerCase() !== tooltip.title.trim().toLowerCase();

  return (
    <div
      style={{ top: tooltip.top, left: tooltip.left }}
      className="fixed z-50 -translate-y-1/2 pointer-events-none max-w-[260px] rounded-md bg-[#0f172a] border border-white/15 px-2.5 py-1.5 shadow-xl text-left"
    >
      <div className="flex items-center gap-1.5">
        {tooltip.indexNo !== undefined && (
          <span className="shrink-0 min-w-[18px] h-4 px-1 rounded bg-white/10 text-[9.5px] font-mono font-bold text-sky-200 flex items-center justify-center">
            {tooltip.indexNo}
          </span>
        )}
        <span className="text-[11px] font-bold text-white leading-tight">
          {tooltip.title}
        </span>
      </div>
      {showDescription && (
        <p className="mt-0.5 text-[10px] text-slate-300 leading-snug">
          {tooltip.description}
        </p>
      )}
    </div>
  );
}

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
  const [hoverTooltip, setHoverTooltip] = useState<TooltipState | null>(null);

  const showTooltipFor = (
    e: React.MouseEvent<HTMLElement>,
    title: string,
    description?: string,
    indexNo?: number | string
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setHoverTooltip({
      title,
      description,
      indexNo,
      top: rect.top + rect.height / 2,
      left: rect.right + 8,
    });
  };

  const hideTooltip = () => setHoverTooltip(null);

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
          <div className="flex items-center justify-between gap-2 px-2 py-1 border-b border-white/10 mb-1">
            <span className="flex items-center gap-2 min-w-0">
              <Icon size={13} className="text-sky-300 shrink-0" />
              <span className="text-[11px] font-bold text-white truncate">
                {item.title}
              </span>
            </span>
            {item.indexNo !== undefined && (
              <span className="shrink-0 min-w-[18px] h-4 px-1 rounded bg-white/10 text-[10px] font-mono font-bold text-sky-200 flex items-center justify-center">
                {item.indexNo}
              </span>
            )}
          </div>

          {hasSubItems ? (
            <div className="space-y-0.5">
              {item.subItems!.map((sub, idx) => {
                const isSubActive = isPathActive(sub.path);
                return (
                  <Link
                    key={idx}
                    to={sub.path}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-[11px] font-medium transition-colors ${
                      isSubActive
                        ? "bg-[#0d6b8b] text-white font-semibold"
                        : "text-slate-200 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <span className="truncate">{sub.title}</span>
                    {sub.indexNo !== undefined && (
                      <span className="shrink-0 min-w-[18px] h-4 px-1 rounded bg-white/10 text-[9.5px] font-mono font-bold text-sky-200 flex items-center justify-center">
                        {sub.indexNo}
                      </span>
                    )}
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
          onMouseEnter={(e) =>
            showTooltipFor(e, item.title, item.tooltip, item.indexNo)
          }
          onMouseLeave={hideTooltip}
          className={`w-full flex items-center justify-between px-3 py-2 text-[11.5px] font-semibold transition-colors cursor-pointer ${
            isAnySubActive
              ? "bg-[#0d6b8b] text-white"
              : "text-slate-200 hover:text-white hover:bg-white/10"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 pr-1">
            <Icon size={14} className="shrink-0" />
            <span className="truncate">{item.title}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {item.indexNo !== undefined && (
              <span className="min-w-[20px] h-4 px-1 rounded bg-white/10 text-[10px] font-mono font-bold text-sky-200 flex items-center justify-center">
                {item.indexNo}
              </span>
            )}
            <ChevronDown
              size={13}
              className={`shrink-0 transition-transform ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </div>
        </button>

        {isOpen && (
          <div className="bg-[#0e222e]/60 py-0.5">
            {item.subItems.map((sub, idx) => {
              const isSubActive = isPathActive(sub.path);
              return (
                <Link
                  key={idx}
                  to={sub.path}
                  onMouseEnter={(e) =>
                    showTooltipFor(e, sub.title, sub.tooltip, sub.indexNo)
                  }
                  onMouseLeave={hideTooltip}
                  className={`flex items-center justify-between gap-2 pl-8 pr-3 py-1.5 text-[11px] transition-colors ${
                    isSubActive
                      ? "bg-[#0d6b8b]/80 text-white font-semibold"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <span className="truncate">{sub.title}</span>
                  <span className="flex items-center gap-1 shrink-0">
                    {sub.indexNo !== undefined && (
                      <span className="min-w-[18px] h-4 px-1 rounded bg-white/10 text-[9.5px] font-mono font-bold text-sky-200 flex items-center justify-center">
                        {sub.indexNo}
                      </span>
                    )}
                    {isSubActive && <ChevronRight size={11} className="shrink-0" />}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
        <SidebarHoverTooltip tooltip={hoverTooltip} />
      </div>
    );
  }

  // 3. EXPANDED MODE (Standard Flat Item)
  return (
    <>
      <Link
        to={item.path}
        onMouseEnter={(e) =>
          showTooltipFor(e, item.title, item.tooltip, item.indexNo)
        }
        onMouseLeave={hideTooltip}
        className={`flex items-center justify-between gap-2 px-3 py-2 text-[11.5px] font-semibold transition-colors ${
          isActive
            ? "bg-[#0d6b8b] text-white"
            : "text-slate-200 hover:text-white hover:bg-white/10"
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon size={14} className="shrink-0" />
          <span className="truncate">{item.title}</span>
        </span>
        {item.indexNo !== undefined && (
          <span className="shrink-0 min-w-[20px] h-4 px-1 rounded bg-white/10 text-[10px] font-mono font-bold text-sky-200 flex items-center justify-center">
            {item.indexNo}
          </span>
        )}
      </Link>
      <SidebarHoverTooltip tooltip={hoverTooltip} />
    </>
  );
};

export default SidebarItem;
