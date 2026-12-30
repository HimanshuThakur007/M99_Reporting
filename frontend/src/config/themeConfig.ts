export interface FontFamilyOption {
  id: string;
  name: string;
  category: string;
  fontFamily: string;
  description: string;
  previewText: string;
}

export interface FontSizePreset {
  id: string;
  label: string;
  scalePercent: number; // e.g. 100 for 100% (16px)
  description: string;
}

export interface AccentColorOption {
  id: string;
  name: string;
  primary: string;
  hover: string;
  light: string;
  border: string;
}

export interface TableFontSizeOption {
  id: "small" | "medium" | "large";
  label: string;
  fontSize: number; // px in AG Grid
  rowHeight: number; // px in AG Grid
  headerHeight: number;
}

export interface ThemeSettings {
  themeMode: "light" | "dark" | "system";
  fontFamily: string;
  fontScale: number; // percentage (80 - 130)
  tableFontSize: "small" | "medium" | "large";
  accentColorId: string;
}

export const FONT_FAMILIES: FontFamilyOption[] = [
  {
    id: "plus-jakarta",
    name: "Plus Jakarta Sans",
    category: "Sans-Serif (Default)",
    fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    description: "Modern, clean, and highly legible for enterprise dashboards and analytical tables.",
    previewText: "Revenue ₹8.42 Cr • Inventory Units 48,210",
  },
  {
    id: "inter",
    name: "Inter",
    category: "Sans-Serif",
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    description: "Engineered by Figma specifically for computer screens and micro-typography.",
    previewText: "Revenue ₹8.42 Cr • Inventory Units 48,210",
  },
  {
    id: "outfit",
    name: "Outfit",
    category: "Geometric Sans",
    fontFamily: "'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    description: "Contemporary geometric typeface with personality and spacious counters.",
    previewText: "Revenue ₹8.42 Cr • Inventory Units 48,210",
  },
  {
    id: "roboto",
    name: "Roboto",
    category: "Neo-Grotesque",
    fontFamily: "'Roboto', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif",
    description: "Google's signature dual-nature font: mechanical skeleton and open friendly curves.",
    previewText: "Revenue ₹8.42 Cr • Inventory Units 48,210",
  },
  {
    id: "poppins",
    name: "Poppins",
    category: "Geometric Display",
    fontFamily: "'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    description: "Geometric sans-serif with friendly circular proportions and strong headings.",
    previewText: "Revenue ₹8.42 Cr • Inventory Units 48,210",
  },
  {
    id: "jetbrains-mono",
    name: "JetBrains Mono",
    category: "Monospace",
    fontFamily: "'JetBrains Mono', 'Courier New', monospace",
    description: "Fixed-width coding font designed for tabular ledger numbers and code alignments.",
    previewText: "Revenue ₹8.42 Cr • Inventory Units 48,210",
  },
  {
    id: "system",
    name: "System Native",
    category: "Native OS",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    description: "Blazing fast native operating system font (SF Pro on Apple, Segoe on Windows).",
    previewText: "Revenue ₹8.42 Cr • Inventory Units 48,210",
  },
];

export const FONT_SIZE_PRESETS: FontSizePreset[] = [
  {
    id: "compact",
    label: "Compact",
    scalePercent: 87.5, // 14px root
    description: "High-density data view. Fits more rows and charts on screen.",
  },
  {
    id: "normal",
    label: "Default (Balanced)",
    scalePercent: 100, // 16px root
    description: "Standard balanced enterprise readability across all devices.",
  },
  {
    id: "large",
    label: "Comfortable",
    scalePercent: 112.5, // 18px root
    description: "Enlarged text size for easier reading and reduced eye strain.",
  },
  {
    id: "extra-large",
    label: "Extra Large",
    scalePercent: 125, // 20px root
    description: "High-visibility accessibility mode for presentations and larger displays.",
  },
];

export const TABLE_FONT_SIZES: Record<string, TableFontSizeOption> = {
  small: {
    id: "small",
    label: "Compact Rows (11px)",
    fontSize: 11,
    rowHeight: 34,
    headerHeight: 36,
  },
  medium: {
    id: "medium",
    label: "Standard (12px)",
    fontSize: 12,
    rowHeight: 40,
    headerHeight: 42,
  },
  large: {
    id: "large",
    label: "Spacious (13.5px)",
    fontSize: 13.5,
    rowHeight: 48,
    headerHeight: 46,
  },
};

export const ACCENT_COLORS: AccentColorOption[] = [
  {
    id: "corporate-blue",
    name: "Navy Blue (Default)",
    primary: "#264796",
    hover: "#1c3570",
    light: "#eef2fa",
    border: "#dce3f5",
  },
  {
    id: "indigo",
    name: "Modern Indigo",
    primary: "#4f46e5",
    hover: "#4338ca",
    light: "#eef2ff",
    border: "#e0e7ff",
  },
  {
    id: "emerald",
    name: "Emerald Green",
    primary: "#059669",
    hover: "#047857",
    light: "#ecfdf5",
    border: "#d1fae5",
  },
  {
    id: "slate",
    name: "Slate Executive",
    primary: "#0f172a",
    hover: "#1e293b",
    light: "#f1f5f9",
    border: "#e2e8f0",
  },
  {
    id: "violet",
    name: "Royal Violet",
    primary: "#7c3aed",
    hover: "#6d28d9",
    light: "#f5f3ff",
    border: "#ede9fe",
  },
  {
    id: "sap-fiori",
    name: "SAP Fiori Blue",
    primary: "#0a6ed1",
    hover: "#0854a0",
    light: "#ebf5ff",
    border: "#cde3fa",
  },
  {
    id: "erp-teal",
    name: "Enterprise ERP Teal",
    primary: "#0d6b8b",
    hover: "#09526b",
    light: "#eef7fa",
    border: "#cde6ef",
  },
  {
    id: "amber",
    name: "Warm Bronze",
    primary: "#b45309",
    hover: "#92400e",
    light: "#fffbeb",
    border: "#fef3c7",
  },
];

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  themeMode: "light",
  fontFamily: "plus-jakarta",
  fontScale: 100,
  tableFontSize: "medium",
  accentColorId: "corporate-blue",
};

export const ERP_CLASSIC_PRESET: ThemeSettings = {
  themeMode: "light",
  fontFamily: "system",
  fontScale: 87.5,
  tableFontSize: "small",
  accentColorId: "sap-fiori",
};

export const THEME_STORAGE_KEY = "erp_theme_typography_config";
