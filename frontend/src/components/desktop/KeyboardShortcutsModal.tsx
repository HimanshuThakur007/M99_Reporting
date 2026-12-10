import { Keyboard, X } from "lucide-react";
import { useDesktop, MOD_KEY, ALT_KEY } from "../../context/DesktopContext";

interface ShortcutGroup {
  title: string;
  items: { keys: string[]; label: string }[];
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: "Navigation",
    items: [
      { keys: [MOD_KEY, "K"], label: "Quick Jump (Any Report or Action)" },
      { keys: [ALT_KEY, "H"], label: "Go to Dashboard" },
      { keys: [ALT_KEY, "D"], label: "Go to Data Sync & Summary" },
      { keys: [ALT_KEY, "A"], label: "Go to API Catalog" },
      { keys: [ALT_KEY, "S"], label: "Go to Settings" },
      { keys: [ALT_KEY, "B"], label: "Toggle Sidebar (Open / Collapse)" },
    ],
  },
  {
    title: "Tabs & Appearance",
    items: [
      { keys: [ALT_KEY, "["], label: `Previous Open Tab (or ${ALT_KEY} + ←)` },
      { keys: [ALT_KEY, "]"], label: `Next Open Tab (or ${ALT_KEY} + →)` },
      { keys: [ALT_KEY, "1–9"], label: "Jump to Tab 1–9" },
      { keys: [ALT_KEY, "W"], label: "Close Current Tab" },
      { keys: [ALT_KEY, "Shift", "W"], label: "Close All Tabs" },
      { keys: [ALT_KEY, "T"], label: "Toggle Light / Dark Theme" },
    ],
  },
  {
    title: "Reports & Filters",
    items: [
      { keys: [ALT_KEY, "F"], label: "Toggle Filter Bar" },
      { keys: [ALT_KEY, "R"], label: "Refresh Current Page / Report" },
      { keys: [ALT_KEY, "E"], label: "Export Excel (Active Report)" },
      { keys: [MOD_KEY, "Enter"], label: `Apply / Search Filters (or ${ALT_KEY} + Enter)` },
      { keys: ["Esc"], label: "Close Modal or Filter Bar" },
      { keys: [MOD_KEY, "?"], label: "Show / Hide This Shortcuts Guide (or ?)" },
    ],
  },
];

export default function KeyboardShortcutsModal() {
  const { isShortcutsHelpOpen, setShortcutsHelpOpen } = useDesktop();

  if (!isShortcutsHelpOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/40"
      onClick={() => setShortcutsHelpOpen(false)}
    >
      <div
        className="w-full max-w-2xl rounded-[4px] bg-white dark:bg-[#0b1120] border border-slate-300 dark:border-slate-700 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#0d6b8b] text-white border-b border-[#084e66]">
          <div className="flex items-center gap-2">
            <Keyboard size={15} />
            <h2 className="text-xs font-black uppercase tracking-wider">
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShortcutsHelpOpen(false)}
            className="p-1 rounded-[3px] hover:bg-white/15 cursor-pointer transition-colors"
            title="Close (Esc)"
          >
            <X size={14} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 max-h-[75vh] overflow-y-auto">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="space-y-2">
              <h3 className="text-[10px] font-black uppercase tracking-wider text-[#0d6b8b] dark:text-sky-400 border-b border-slate-200 dark:border-slate-800 pb-1">
                {group.title}
              </h3>
              <div className="space-y-2">
                {group.items.map((item) => (
                  <div
                    key={item.label}
                    className="flex flex-col gap-1 text-[11px]"
                  >
                    <div className="flex flex-wrap items-center gap-1">
                      {item.keys.map((k, i) => (
                        <span key={k} className="inline-flex items-center gap-1">
                          <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded-[3px] bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
                            {k}
                          </kbd>
                          {i < item.keys.length - 1 && (
                            <span className="text-slate-400 text-[10px]">+</span>
                          )}
                        </span>
                      ))}
                    </div>
                    <span className="text-slate-600 dark:text-slate-300 text-[10.5px] leading-snug">
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 bg-slate-50 dark:bg-[#0f172a] border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
          <span>Works across Dashboard, Reports, Data Sync, API Catalog & Settings</span>
          <span>
            Press <kbd className="font-mono font-bold">Esc</kbd> to close
          </span>
        </div>
      </div>
    </div>
  );
}
