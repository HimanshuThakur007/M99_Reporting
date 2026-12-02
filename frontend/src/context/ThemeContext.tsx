import React, { createContext, useContext, useEffect, useState, useMemo } from "react";
import {
  FONT_FAMILIES,
  ACCENT_COLORS,
  TABLE_FONT_SIZES,
  DEFAULT_THEME_SETTINGS,
  THEME_STORAGE_KEY,
  type ThemeSettings,
  type FontFamilyOption,
  type AccentColorOption,
  type TableFontSizeOption,
} from "../config/themeConfig";

interface ThemeContextType {
  settings: ThemeSettings;
  activeFont: FontFamilyOption;
  activeAccent: AccentColorOption;
  activeTableFont: TableFontSizeOption;
  isDark: boolean;
  setFontFamily: (fontId: string) => void;
  setFontScale: (scale: number) => void;
  setTableFontSize: (size: "small" | "medium" | "large") => void;
  setThemeMode: (mode: "light" | "dark" | "system") => void;
  setAccentColor: (colorId: string) => void;
  resetDefaults: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [settings, setSettings] = useState<ThemeSettings>(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Correct legacy rounded preset values (88 -> 87.5, 113 -> 112.5)
        if (parsed.fontScale === 88) parsed.fontScale = 87.5;
        if (parsed.fontScale === 113) parsed.fontScale = 112.5;
        return { ...DEFAULT_THEME_SETTINGS, ...parsed };
      }
      // Migrate legacy theme-mode if present
      const legacyTheme = localStorage.getItem("theme-mode");
      if (legacyTheme === "dark" || legacyTheme === "light") {
        return { ...DEFAULT_THEME_SETTINGS, themeMode: legacyTheme };
      }
    } catch {
      // fallback to defaults on error
    }
    return DEFAULT_THEME_SETTINGS;
  });

  // Track system preference for dark mode
  const [systemIsDark, setSystemIsDark] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
      : false
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => setSystemIsDark(e.matches);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, []);

  const isDark = useMemo(() => {
    if (settings.themeMode === "dark") return true;
    if (settings.themeMode === "light") return false;
    return systemIsDark;
  }, [settings.themeMode, systemIsDark]);

  const activeFont = useMemo(() => {
    return (
      FONT_FAMILIES.find((f) => f.id === settings.fontFamily) ||
      FONT_FAMILIES[0]
    );
  }, [settings.fontFamily]);

  const activeAccent = useMemo(() => {
    return (
      ACCENT_COLORS.find((c) => c.id === settings.accentColorId) ||
      ACCENT_COLORS[0]
    );
  }, [settings.accentColorId]);

  const activeTableFont = useMemo(() => {
    return TABLE_FONT_SIZES[settings.tableFontSize] || TABLE_FONT_SIZES.medium;
  }, [settings.tableFontSize]);

  // Apply theme & typography CSS properties to document root
  useEffect(() => {
    const root = document.documentElement;

    // 1. Root Font Scaling (seamlessly scales rem-based typography everywhere)
    root.style.fontSize = `${settings.fontScale}%`;
    root.style.setProperty("--app-font-scale", `${settings.fontScale}%`);

    // 2. Global Font Family
    root.style.setProperty("--font-sans", activeFont.fontFamily);
    document.body.style.fontFamily = activeFont.fontFamily;

    // 3. Accent Color Variables
    root.style.setProperty("--color-primary", activeAccent.primary);
    root.style.setProperty("--color-primary-hover", activeAccent.hover);
    root.style.setProperty("--color-accent", activeAccent.primary);
    root.style.setProperty("--color-accent-hover", activeAccent.hover);

    const accentLight = isDark
      ? `${activeAccent.primary}20`
      : activeAccent.light;
    const accentBorder = isDark
      ? `${activeAccent.primary}45`
      : activeAccent.border;

    root.style.setProperty("--color-accent-light", accentLight);
    root.style.setProperty("--color-accent-border", accentBorder);

    // 4. AG-Grid dynamic typography tokens
    root.style.setProperty("--app-ag-font-size", `${activeTableFont.fontSize}px`);
    root.style.setProperty("--app-ag-row-height", `${activeTableFont.rowHeight}px`);
    root.style.setProperty("--app-ag-header-height", `${activeTableFont.headerHeight}px`);
    root.style.setProperty(
      "--app-ag-compact-font-size",
      `${Math.max(10, activeTableFont.fontSize - 0.5)}px`
    );

    // 5. Dark Mode
    if (isDark) {
      root.classList.add("dark");
      document.body.classList.add("dark");
      localStorage.setItem("theme-mode", "dark");
    } else {
      root.classList.remove("dark");
      document.body.classList.remove("dark");
      localStorage.setItem("theme-mode", "light");
    }

    // Persist to localStorage
    try {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore quota errors
    }

    // Fire broadcast events for any listeners
    window.dispatchEvent(new Event("app-theme-change"));
    window.dispatchEvent(new Event("app-typography-change"));
  }, [settings, isDark, activeFont, activeAccent, activeTableFont]);

  const setFontFamily = (fontId: string) => {
    setSettings((prev) => ({ ...prev, fontFamily: fontId }));
  };

  const setFontScale = (scale: number) => {
    // clamp scale between 80% and 130%, preserving up to 1 decimal place (e.g. 87.5, 112.5)
    const clamped = Math.min(130, Math.max(80, Math.round(scale * 10) / 10));
    setSettings((prev) => ({ ...prev, fontScale: clamped }));
  };

  const setTableFontSize = (size: "small" | "medium" | "large") => {
    setSettings((prev) => ({ ...prev, tableFontSize: size }));
  };

  const setThemeMode = (mode: "light" | "dark" | "system") => {
    setSettings((prev) => ({ ...prev, themeMode: mode }));
  };

  const setAccentColor = (colorId: string) => {
    setSettings((prev) => ({ ...prev, accentColorId: colorId }));
  };

  const resetDefaults = () => {
    setSettings(DEFAULT_THEME_SETTINGS);
  };

  return (
    <ThemeContext.Provider
      value={{
        settings,
        activeFont,
        activeAccent,
        activeTableFont,
        isDark,
        setFontFamily,
        setFontScale,
        setTableFontSize,
        setThemeMode,
        setAccentColor,
        resetDefaults,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
