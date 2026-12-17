import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { LayoutDashboard } from "lucide-react";
import { sidebarSections } from "../features/sidebarMenu/data/menuData";
import { useAuth } from "./AuthContext";

export const IS_MAC =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
export const MOD_KEY = IS_MAC ? "Cmd" : "Ctrl";
export const ALT_KEY = IS_MAC ? "Option" : "Alt";

export interface DesktopAppItem {
  id: string;
  title: string;
  section: string;
  path: string;
  tooltip?: string;
  icon: LucideIcon;
  parentTitle?: string;
}

export interface DesktopTab {
  path: string;
  title: string;
  section: string;
}

interface DesktopContextType {
  appCatalog: DesktopAppItem[];
  tabs: DesktopTab[];
  activePath: string;
  activeApp: DesktopAppItem | undefined;
  isQuickJumpOpen: boolean;
  isShortcutsHelpOpen: boolean;
  openApp: (path: string) => void;
  closeTab: (path: string) => void;
  closeOtherTabs: (path: string) => void;
  closeAllTabs: () => void;
  setQuickJumpOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setShortcutsHelpOpen: React.Dispatch<React.SetStateAction<boolean>>;
  getAppByPath: (path: string) => DesktopAppItem | undefined;
}

const DesktopContext = createContext<DesktopContextType | undefined>(undefined);

const TABS_STORAGE_KEY = "m99_erp_mdi_tabs_v1";

function buildAppCatalog(): DesktopAppItem[] {
  const catalog: DesktopAppItem[] = [];
  const seenPaths = new Set<string>();

  for (const section of sidebarSections) {
    for (const item of section.items) {
      if (item.subItems && item.subItems.length > 0) {
        for (const sub of item.subItems) {
          if (!seenPaths.has(sub.path)) {
            seenPaths.add(sub.path);
            catalog.push({
              id: `${item.id}-${sub.path}`,
              title: sub.title,
              parentTitle: item.title,
              section: section.section,
              path: sub.path,
              tooltip: sub.tooltip || item.tooltip,
              icon: item.icon,
            });
          }
        }
      } else if (!seenPaths.has(item.path)) {
        seenPaths.add(item.path);
        catalog.push({
          id: `${item.id}`,
          title: item.title,
          section: section.section,
          path: item.path,
          tooltip: item.tooltip,
          icon: item.icon,
        });
      }
    }
  }

  return catalog;
}

export const DesktopProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, permissions, canAccessPath } = useAuth();

  const fullCatalog = useMemo(() => buildAppCatalog(), []);
  const appCatalog = useMemo(
    () => (user ? fullCatalog.filter((app) => canAccessPath(app.path)) : []),
    [fullCatalog, user, permissions, canAccessPath],
  );

  const getAppByPath = useCallback(
    (path: string): DesktopAppItem | undefined => {
      const cleanPath = path.split("?")[0];
      return (
        appCatalog.find((a) => a.path === path) ||
        appCatalog.find((a) => a.path === cleanPath)
      );
    },
    [appCatalog]
  );

  const currentFullPath = location.pathname + location.search;

  const [tabs, setTabs] = useState<DesktopTab[]>(() => {
    try {
      const saved = sessionStorage.getItem(TABS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    const initialApp = getAppByPath(currentFullPath);
    return [
      {
        path: currentFullPath || "/dashboard",
        title: initialApp?.title || "Executive Dashboard",
        section: initialApp?.section || "Overview",
      },
    ];
  });

  const [isQuickJumpOpen, setQuickJumpOpen] = useState(false);
  const [isShortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);

  // Sync current route into open MDI tabs & prune unauthorized tabs
  useEffect(() => {
    if (!user) return;
    setTabs((prev) => {
      const allowedPrev = prev.filter((t) => canAccessPath(t.path.split("?")[0]));
      if (!location.pathname || location.pathname === "/" || !canAccessPath(location.pathname)) {
        return allowedPrev;
      }
      if (allowedPrev.some((t) => t.path === currentFullPath)) {
        return allowedPrev;
      }
      const matched = getAppByPath(currentFullPath);
      const title = matched?.title || "Analytics Report";
      const section = matched?.section || "Workspace";
      return [...allowedPrev, { path: currentFullPath, title, section }];
    });
  }, [currentFullPath, getAppByPath, location.pathname, user, permissions, canAccessPath]);

  // Persist open MDI tabs
  useEffect(() => {
    try {
      sessionStorage.setItem(TABS_STORAGE_KEY, JSON.stringify(tabs));
    } catch {
      // ignore
    }
  }, [tabs]);

  const openApp = useCallback(
    (path: string) => {
      setQuickJumpOpen(false);
      setShortcutsHelpOpen(false);
      if (currentFullPath !== path) {
        navigate(path);
      }
    },
    [currentFullPath, navigate]
  );

  const closeTab = useCallback(
    (path: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) {
          // Keep at least Dashboard open as base workspace tab
          if (path !== "/dashboard") {
            navigate("/dashboard");
            return [
              {
                path: "/dashboard",
                title: "Executive Dashboard",
                section: "Overview",
              },
            ];
          }
          return prev;
        }
        const idx = prev.findIndex((t) => t.path === path);
        if (idx === -1) return prev;
        const nextTabs = prev.filter((t) => t.path !== path);

        if (currentFullPath === path) {
          const fallbackTab = nextTabs[Math.min(idx, nextTabs.length - 1)];
          navigate(fallbackTab.path);
        }
        return nextTabs;
      });
    },
    [currentFullPath, navigate]
  );

  const closeOtherTabs = useCallback(
    (path: string) => {
      setTabs((prev) => prev.filter((t) => t.path === path));
      if (currentFullPath !== path) {
        navigate(path);
      }
    },
    [currentFullPath, navigate]
  );

  const closeAllTabs = useCallback(() => {
    setTabs([
      {
        path: "/dashboard",
        title: "Executive Dashboard",
        section: "Overview",
      },
    ]);
    if (currentFullPath !== "/dashboard") {
      navigate("/dashboard");
    }
  }, [currentFullPath, navigate]);

  // Global keyboard shortcuts for full ERP keyboard control
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        el.isContentEditable
      );
    };

    const triggerActivePageAction = (action: "filters" | "refresh" | "export") => {
      const mainEl = document.querySelector("main");
      if (!mainEl) return;

      const explicit = mainEl.querySelector<HTMLButtonElement>(
        `button[data-shortcut="${action}"]`
      );
      if (explicit && !explicit.disabled) {
        explicit.click();
        return;
      }

      const buttons = Array.from(mainEl.querySelectorAll<HTMLButtonElement>("button"));
      const match = buttons.find((btn) => {
        if (btn.disabled || btn.offsetParent === null) return false;
        const text = (btn.textContent || "").trim().toLowerCase();
        const title = (btn.getAttribute("title") || "").toLowerCase();
        if (action === "filters") return text.startsWith("filters") || title.includes("filter");
        if (action === "refresh") return text === "refresh" || title.includes("refresh");
        if (action === "export") return text === "excel" || title.includes("export");
        return false;
      });
      match?.click();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const code = e.code;

      // Ctrl/Cmd + K -> Quick Jump
      if ((e.metaKey || e.ctrlKey) && key === "k") {
        e.preventDefault();
        setShortcutsHelpOpen(false);
        setQuickJumpOpen((prev) => !prev);
        return;
      }

      // Ctrl/Cmd + / or Ctrl/Cmd + ? or standalone ? (outside inputs) -> Shortcuts Cheat Sheet
      if (
        ((e.metaKey || e.ctrlKey) && (e.key === "/" || e.key === "?")) ||
        (!e.metaKey && !e.ctrlKey && !e.altKey && e.key === "?" && !isTypingTarget(e.target))
      ) {
        e.preventDefault();
        setQuickJumpOpen(false);
        setShortcutsHelpOpen((prev) => !prev);
        return;
      }

      if (e.key === "Escape") {
        setQuickJumpOpen(false);
        setShortcutsHelpOpen(false);
        return;
      }

      if (!e.altKey || e.metaKey || e.ctrlKey) return;

      // Alt + Shift + W -> Close All Tabs
      if (e.shiftKey && (key === "w" || code === "KeyW")) {
        e.preventDefault();
        closeAllTabs();
        return;
      }

      if (e.shiftKey) return;

      // Navigation shortcuts
      if (key === "b" || code === "KeyB") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("erp-toggle-sidebar"));
      } else if (key === "t" || code === "KeyT") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("erp-toggle-theme"));
      } else if (key === "h" || code === "KeyH") {
        e.preventDefault();
        openApp("/dashboard");
      } else if (key === "s" || code === "KeyS") {
        e.preventDefault();
        openApp("/settings");
      } else if (key === "d" || code === "KeyD") {
        e.preventDefault();
        openApp("/data-sync");
      } else if (key === "a" || code === "KeyA") {
        e.preventDefault();
        openApp("/api-docs");
      } else if (key === "f" || code === "KeyF") {
        e.preventDefault();
        triggerActivePageAction("filters");
      } else if (key === "r" || code === "KeyR") {
        e.preventDefault();
        triggerActivePageAction("refresh");
      } else if (key === "e" || code === "KeyE") {
        e.preventDefault();
        triggerActivePageAction("export");
      } else if (key === "w" || code === "KeyW") {
        e.preventDefault();
        closeTab(currentFullPath);
      } else if (e.key === "[" || e.key === "ArrowLeft") {
        if (tabs.length > 1) {
          e.preventDefault();
          const idx = tabs.findIndex((t) => t.path === currentFullPath);
          const prevIdx = idx <= 0 ? tabs.length - 1 : idx - 1;
          navigate(tabs[prevIdx].path);
        }
      } else if (e.key === "]" || e.key === "ArrowRight") {
        if (tabs.length > 1) {
          e.preventDefault();
          const idx = tabs.findIndex((t) => t.path === currentFullPath);
          const nextIdx = idx === -1 || idx >= tabs.length - 1 ? 0 : idx + 1;
          navigate(tabs[nextIdx].path);
        }
      } else if (/^[1-9]$/.test(e.key)) {
        const targetIdx = Number(e.key) - 1;
        if (tabs[targetIdx]) {
          e.preventDefault();
          navigate(tabs[targetIdx].path);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [tabs, currentFullPath, navigate, openApp, closeTab, closeAllTabs]);

  const activeApp = useMemo(() => {
    return (
      getAppByPath(currentFullPath) || {
        id: "default",
        title: "Executive Dashboard",
        section: "Overview",
        path: currentFullPath,
        icon: LayoutDashboard,
      }
    );
  }, [currentFullPath, getAppByPath]);

  return (
    <DesktopContext.Provider
      value={{
        appCatalog,
        tabs,
        activePath: currentFullPath,
        activeApp,
        isQuickJumpOpen,
        isShortcutsHelpOpen,
        openApp,
        closeTab,
        closeOtherTabs,
        closeAllTabs,
        setQuickJumpOpen,
        setShortcutsHelpOpen,
        getAppByPath,
      }}
    >
      {children}
    </DesktopContext.Provider>
  );
};

export const useDesktop = () => {
  const ctx = useContext(DesktopContext);
  if (!ctx) {
    throw new Error("useDesktop must be used within a DesktopProvider");
  }
  return ctx;
};
