import { useState, useMemo } from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  LogOut,
  Search,
  Layers,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import Logo from "./Logo";
import SidebarGroup from "./SidebarGroup";
import { useSidebar } from "../hooks/useSidebar";

interface SidebarProps {
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

const Sidebar = ({
  isMobileOpen,
  onCloseMobile,
  isCollapsed,
  onToggleCollapse,
}: SidebarProps) => {
  const { sections } = useSidebar();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");

  const handleLogout = () => {
    onCloseMobile();
    navigate("/");
  };

  // Filter navigation items by search query
  const filteredSections = useMemo(() => {
    if (!searchQuery.trim()) return sections;
    const q = searchQuery.toLowerCase().trim();

    return sections
      .map((section) => {
        const matchingItems = section.items
          .map((item) => {
            const matchesParent =
              item.title.toLowerCase().includes(q) ||
              (item.tooltip && item.tooltip.toLowerCase().includes(q));
            const matchingSubItems = item.subItems?.filter(
              (sub) =>
                sub.title.toLowerCase().includes(q) ||
                (sub.tooltip && sub.tooltip.toLowerCase().includes(q))
            );

            if (matchesParent) {
              return item;
            }
            if (matchingSubItems && matchingSubItems.length > 0) {
              return {
                ...item,
                subItems: matchingSubItems,
              };
            }
            return null;
          })
          .filter(Boolean) as typeof section.items;

        return {
          ...section,
          items: matchingItems,
        };
      })
      .filter((section) => section.items.length > 0);
  }, [sections, searchQuery]);

  const renderSidebarContent = (collapsed: boolean, isMobile: boolean) => (
    <div className="flex flex-col h-full justify-between select-none">
      {/* 1. Header Section */}
      <div className="shrink-0 space-y-3 px-3 pt-4 pb-2 border-b border-slate-200/70 dark:border-slate-800/80">
        <div
          className={`flex items-center ${
            collapsed ? "justify-center" : "justify-between px-1"
          }`}
        >
          <Logo isCollapsed={collapsed} />
          {isMobile && (
            <button
              onClick={onCloseMobile}
              className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Quick Search Bar (Only when expanded) */}
        {!collapsed && (
          <div className="relative px-0.5 pt-1">
            <div className="relative flex items-center">
              <Search
                size={13}
                className="absolute left-2.5 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Quick jump..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-8 pl-7 pr-6 rounded-lg bg-slate-100/90 dark:bg-slate-850/80 text-[11px] text-slate-800 dark:text-slate-200 placeholder:text-slate-400 border border-slate-200/60 dark:border-slate-800/80 focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X size={11} />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 2. Scrollable Navigation List */}
      <div
        className={`flex-1 overflow-y-auto py-3 space-y-4 sidebar-scrollbar ${
          collapsed ? "px-1.5" : "px-3"
        }`}
      >
        {filteredSections.length > 0 ? (
          filteredSections.map((section) => (
            <SidebarGroup
              key={section.id}
              title={section.section}
              items={section.items}
              isCollapsed={collapsed}
            />
          ))
        ) : (
          <div className="py-8 text-center px-2">
            <Layers className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-700 mb-2" />
            <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 block">
              No reports match "{searchQuery}"
            </span>
            <button
              onClick={() => setSearchQuery("")}
              className="text-[10px] text-accent font-bold mt-1 hover:underline cursor-pointer"
            >
              Clear search
            </button>
          </div>
        )}
      </div>

      {/* 3. Footer Section (User Profile Card) */}
      <div className="shrink-0 space-y-2.5 px-3 pb-3 pt-2 border-t border-slate-200/70 dark:border-slate-800/80 bg-slate-50/50 dark:bg-[#070b14]/50">
        {/* User Profile Card */}
        <div
          className={`flex items-center ${
            collapsed ? "flex-col gap-2 justify-center" : "justify-between"
          } p-1`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {/* User Avatar with Presence Dot */}
            <div className="relative shrink-0">
              <div className="h-8 w-8 rounded-xl bg-gradient-to-tr from-accent to-blue-600 text-white font-extrabold text-[11px] flex items-center justify-center shadow-xs">
                AD
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#070b14]" />
            </div>

            {!collapsed && (
              <div className="leading-tight min-w-0">
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate block">
                  Administrator
                </span>
                <span className="text-[9px] text-slate-400 dark:text-slate-500 font-medium flex items-center gap-1 mt-0.5">
                  <UserCheck size={9} className="text-emerald-500" />
                  <span>Verified Session</span>
                </span>
              </div>
            )}
          </div>

          {/* Logout Action Button */}
          <button
            type="button"
            onClick={handleLogout}
            className={`h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors cursor-pointer ${
              collapsed ? "w-8 h-8" : ""
            }`}
            title="Log Out"
          >
            <LogOut size={13} className="stroke-[2.2]" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* 1. Desktop Sidebar Container */}
      <aside
        className={`${
          isCollapsed ? "w-16" : "w-64"
        } shrink-0 hidden lg:flex flex-col bg-white/95 dark:bg-[#070b14]/95 backdrop-blur-md border-r border-slate-200/80 dark:border-slate-800/80 text-slate-600 dark:text-slate-400 relative z-40 transition-all duration-300 shadow-[1px_0_10px_rgba(0,0,0,0.02)]`}
      >
        {/* Floating Sidebar Collapse Toggle Button */}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="absolute -right-3 top-6 z-50 h-6 w-6 rounded-full bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 shadow-md text-slate-500 dark:text-slate-400 hover:text-accent dark:hover:text-accent flex items-center justify-center cursor-pointer transition-all hover:scale-110 active:scale-95"
          title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          {isCollapsed ? (
            <ChevronRight size={13} className="stroke-[2.5]" />
          ) : (
            <ChevronLeft size={13} className="stroke-[2.5]" />
          )}
        </button>

        {renderSidebarContent(isCollapsed, false)}
      </aside>

      {/* 2. Mobile Sidebar Slideout Drawer */}
      {isMobileOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-45 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          {/* Drawer Panel */}
          <aside className="fixed left-0 top-0 z-50 flex h-full w-68 max-w-[85vw] flex-col bg-white dark:bg-[#070b14] border-r border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 shadow-2xl animate-slideIn transition-all">
            {renderSidebarContent(false, true)}
          </aside>
        </>
      )}
    </>
  );
};

export default Sidebar;
