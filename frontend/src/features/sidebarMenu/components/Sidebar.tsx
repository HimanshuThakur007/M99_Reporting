import { useState, useMemo } from "react";
import { X, Search, Layers } from "lucide-react";
import SidebarGroup from "./SidebarGroup";
import { useSidebar } from "../hooks/useSidebar";

interface SidebarProps {
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  isCollapsed: boolean;
}

const Sidebar = ({
  isMobileOpen,
  onCloseMobile,
  isCollapsed,
}: SidebarProps) => {
  const { sections } = useSidebar();
  const [searchQuery, setSearchQuery] = useState("");

  const filteredSections = useMemo(() => {
    if (!searchQuery.trim()) return sections;
    const q = searchQuery.toLowerCase().trim();

    return sections
      .map((section) => {
        const matchingItems = section.items
          .map((item) => {
            const matchesParent =
              item.title.toLowerCase().includes(q) ||
              (item.tooltip && item.tooltip.toLowerCase().includes(q)) ||
              (item.indexNo !== undefined && String(item.indexNo).toLowerCase().includes(q));
            const matchingSubItems = item.subItems?.filter(
              (sub) =>
                sub.title.toLowerCase().includes(q) ||
                (sub.tooltip && sub.tooltip.toLowerCase().includes(q)) ||
                (sub.indexNo !== undefined && String(sub.indexNo).toLowerCase().includes(q))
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
      {/* Mobile Header */}
      {isMobile && (
        <div className="shrink-0 flex items-center justify-between px-3 h-10 bg-[#0a4f66] border-b border-white/10">
          <span className="text-xs font-extrabold tracking-wider text-white uppercase">
            Market99 Reports
          </span>
          <button
            onClick={onCloseMobile}
            className="h-7 w-7 rounded flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Search Bar (Expanded mode) */}
      {!collapsed && (
        <div className="shrink-0 px-2.5 pt-2.5 pb-1.5 border-b border-white/10">
          <div className="relative flex items-center">
            <Search
              size={12}
              className="absolute left-2.5 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              placeholder="Search modules..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-7 pl-7 pr-6 rounded bg-[#0e222e] text-[11px] text-white placeholder:text-slate-400 border border-white/15 focus:outline-none focus:border-[#0d6b8b]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={11} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Navigation List */}
      <div
        className={`flex-1 overflow-y-auto sidebar-scrollbar ${
          collapsed ? "py-1.5 space-y-0.5" : "py-2 space-y-3"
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
            <Layers className="mx-auto h-6 w-6 text-slate-400 mb-1.5" />
            <span className="text-[11px] font-medium text-slate-300 block">
              No reports match "{searchQuery}"
            </span>
            <button
              onClick={() => setSearchQuery("")}
              className="text-[10px] text-sky-300 font-bold mt-1 hover:underline cursor-pointer"
            >
              Clear search
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Dark Navy-Teal Rail / Sidebar */}
      <aside
        className={`${
          isCollapsed ? "w-12" : "w-56"
        } shrink-0 hidden lg:flex flex-col bg-[#163344] dark:bg-[#0d1f2a] border-r border-[#0e222e] text-slate-200 relative z-40 transition-all duration-200`}
      >
        {renderSidebarContent(isCollapsed, false)}
      </aside>

      {/* Mobile Sidebar Slideout Drawer */}
      {isMobileOpen && (
        <>
          <div
            className="fixed inset-0 z-45 bg-black/50 transition-opacity"
            onClick={onCloseMobile}
          />
          <aside className="fixed left-0 top-0 z-50 flex h-full w-64 max-w-[85vw] flex-col bg-[#163344] dark:bg-[#0d1f2a] border-r border-[#0e222e] text-slate-200 shadow-2xl">
            {renderSidebarContent(false, true)}
          </aside>
        </>
      )}
    </>
  );
};

export default Sidebar;
