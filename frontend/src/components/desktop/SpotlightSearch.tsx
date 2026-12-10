import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ArrowRight, Sun, Moon, XCircle } from "lucide-react";
import { useDesktop } from "../../context/DesktopContext";
import { useTheme } from "../../context/ThemeContext";

interface ActionItem {
  id: string;
  title: string;
  subtitle: string;
  onSelect: () => void;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

export default function SpotlightSearch() {
  const {
    appCatalog,
    isQuickJumpOpen,
    setQuickJumpOpen,
    openApp,
    closeAllTabs,
  } = useDesktop();
  const { isDark, setThemeMode } = useTheme();

  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isQuickJumpOpen) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isQuickJumpOpen]);

  const items = useMemo<ActionItem[]>(() => {
    const appItems: ActionItem[] = appCatalog.map((app) => ({
      id: app.id,
      title: app.title,
      subtitle: app.parentTitle
        ? `${app.section} › ${app.parentTitle}`
        : app.section,
      icon: app.icon,
      onSelect: () => openApp(app.path),
    }));

    const quickActions: ActionItem[] = [
      {
        id: "action-theme",
        title: isDark ? "Switch to Light Theme" : "Switch to Dark Theme",
        subtitle: "Workspace Action",
        icon: isDark ? Sun : Moon,
        onSelect: () => {
          setThemeMode(isDark ? "light" : "dark");
          setQuickJumpOpen(false);
        },
      },
      {
        id: "action-close-all",
        title: "Close All Open Report Tabs",
        subtitle: "Window Action",
        icon: XCircle,
        onSelect: () => {
          closeAllTabs();
          setQuickJumpOpen(false);
        },
      },
    ];

    const all = [...appItems, ...quickActions];
    const q = query.trim().toLowerCase();
    if (!q) return all;

    return all.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q)
    );
  }, [
    appCatalog,
    closeAllTabs,
    isDark,
    openApp,
    query,
    setQuickJumpOpen,
    setThemeMode,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    const el = listRef.current?.children[selectedIndex] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  if (!isQuickJumpOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        items.length ? (prev - 1 + items.length) % items.length : 0
      );
    } else if (e.key === "Enter" && items[selectedIndex]) {
      e.preventDefault();
      items[selectedIndex].onSelect();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setQuickJumpOpen(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4 bg-slate-950/35"
      onClick={() => setQuickJumpOpen(false)}
    >
      <div
        className="w-full max-w-lg max-h-[72vh] flex flex-col rounded-lg bg-white dark:bg-[#0f172a] border border-slate-300 dark:border-slate-700 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input */}
        <div className="shrink-0 flex items-center gap-2.5 px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b1120]">
          <Search size={15} className="text-primary shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Quick Jump — Type report name or command..."
            className="flex-1 bg-transparent text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 text-[9.5px] font-mono rounded bg-white dark:bg-slate-800 text-slate-500 border border-slate-300 dark:border-slate-700">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div
          ref={listRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-1.5 space-y-0.5 sidebar-scrollbar"
        >
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No matching reports for "{query}"
            </div>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.onSelect}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-left transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-primary text-white"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      size={14}
                      className={`shrink-0 ${
                        isSelected ? "text-white" : "text-primary dark:text-blue-400"
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">
                        {item.title}
                      </div>
                      <div
                        className={`text-[10px] truncate ${
                          isSelected
                            ? "text-white/80"
                            : "text-slate-400 dark:text-slate-500"
                        }`}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <ArrowRight
                    size={12}
                    className={isSelected ? "opacity-100" : "opacity-0"}
                  />
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50 dark:bg-[#0b1120] border-t border-slate-200 dark:border-slate-800 text-[10px] text-slate-400">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
          </div>
          <span>Market99 Quick Jump</span>
        </div>
      </div>
    </div>
  );
}
