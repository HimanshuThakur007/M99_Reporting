import { useState } from "react";
import {
  Type,
  Maximize2,
  Table,
  Palette,
  Sun,
  Moon,
  Laptop,
  RotateCcw,
  Check,
  Sparkles,
  TrendingUp,
  Sliders,
  Eye,
  Database,
  ShieldCheck,
} from "lucide-react";
import { useTheme } from "../../../context/ThemeContext";
import ServerConnectivityView from "../components/ServerConnectivityView";
import {
  FONT_FAMILIES,
  FONT_SIZE_PRESETS,
  TABLE_FONT_SIZES,
  ACCENT_COLORS,
} from "../../../config/themeConfig";

export default function SettingsPage() {
  const {
    settings,
    activeFont,
    activeAccent,
    activeTableFont,
    setFontFamily,
    setFontScale,
    setTableFontSize,
    setThemeMode,
    setAccentColor,
    resetDefaults,
  } = useTheme();

  const [activeTab, setActiveTab] = useState<"server" | "appearance">("appearance");
  const [notification, setNotification] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const handleFontSelect = (id: string, name: string) => {
    setFontFamily(id);
    showToast(`Font family changed to ${name}`);
  };

  const handleScalePreset = (percent: number, label: string) => {
    setFontScale(percent);
    showToast(`Typography scale set to ${label} (${percent}%)`);
  };

  const handleReset = () => {
    resetDefaults();
    showToast("Settings reset to factory defaults");
  };

  return (
    <div className="flex-1 overflow-y-auto p-2 space-y-2.5 animate-fadeIn select-none">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/95 dark:bg-white/95 text-white dark:text-slate-900 shadow-2xl border border-slate-700/80 dark:border-slate-200 text-xs font-bold animate-slideIn backdrop-blur-md">
          <Sparkles size={13} className="text-amber-400 dark:text-amber-600 animate-pulse" />
          <span>{notification}</span>
        </div>
      )}

      {/* Compact Navigation Tabs + Action Bar */}
      <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-850 border border-slate-200/80 dark:border-slate-800">
          <button
            onClick={() => setActiveTab("server")}
            style={activeTab === "server" ? { backgroundColor: activeAccent.primary } : undefined}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              activeTab === "server"
                ? "text-white shadow-2xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Database size={13} />
            <span>Connected Server & Tables</span>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          </button>

          <button
            onClick={() => setActiveTab("appearance")}
            style={activeTab === "appearance" ? { backgroundColor: activeAccent.primary } : undefined}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              activeTab === "appearance"
                ? "text-white shadow-2xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Sliders size={13} />
            <span>Typography & Appearance</span>
          </button>
        </div>

        {activeTab === "appearance" && (
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
            title="Restore factory typography & theme defaults"
          >
            <RotateCcw size={12} />
            <span>Reset Defaults</span>
          </button>
        )}
      </div>

      {/* Tab 1: Server Connectivity View | Tab 2: Appearance */}
      {activeTab === "server" ? (
        <ServerConnectivityView />
      ) : (
        /* Tab 2: Typography & Appearance Grid */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
          {/* Left Column: Configuration Controls (7 cols) */}
          <div className="xl:col-span-7 space-y-3">
            {/* Section 1: Font Family Selection */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-slate-800 shadow-2xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    <Type size={15} />
                  </div>
                  <div>
                    <h2 className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Font Family Specimen
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Active: <span className="font-bold text-accent">{activeFont.name}</span>
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-100 dark:bg-slate-850 px-2 py-0.5 rounded-md">
                  Global System
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {FONT_FAMILIES.map((font) => {
                  const isSelected = font.id === settings.fontFamily;
                  return (
                    <button
                      key={font.id}
                      onClick={() => handleFontSelect(font.id, font.name)}
                      style={{ fontFamily: font.fontFamily }}
                      className={`relative text-left p-2.5 rounded-xl border transition-all duration-150 cursor-pointer ${
                        isSelected
                          ? "border-accent bg-accent/5 dark:bg-accent/15 ring-1 ring-accent/30 shadow-2xs"
                          : "border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/30 hover:border-slate-300 dark:hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {font.name}
                            </span>
                            {isSelected && (
                              <span className="h-3.5 w-3.5 rounded-full bg-accent text-white flex items-center justify-center">
                                <Check size={9} className="stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">
                            {font.category}
                          </span>
                        </div>
                        <span className="text-base font-bold text-slate-400 dark:text-slate-600 select-none">
                          Aa
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                        {font.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Global Font Scale & Sizing */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-slate-800 shadow-2xs space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    <Maximize2 size={18} />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Global UI Typography Scaling
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Dynamically scales root font-size, rem tokens, and layouts
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-800/50 text-indigo-700 dark:text-indigo-300 font-mono text-xs font-black">
                  <span>{settings.fontScale}%</span>
                  <span className="text-[10px] text-indigo-400 font-medium">
                    ({(16 * (settings.fontScale / 100)).toFixed(1)}px base)
                  </span>
                </div>
              </div>

              {/* Scale presets */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {FONT_SIZE_PRESETS.map((preset) => {
                  const isActive = Math.abs(settings.fontScale - preset.scalePercent) < 0.1;
                  return (
                    <button
                      key={preset.id}
                      onClick={() => handleScalePreset(preset.scalePercent, preset.label)}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        isActive
                          ? "border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/30 shadow-xs"
                          : "border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/40 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {preset.label}
                        </span>
                        {isActive && (
                          <Check size={12} className="text-indigo-600 dark:text-indigo-400 stroke-[3]" />
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 block font-medium">
                        {preset.scalePercent}% scale
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Continuous range slider */}
              <div className="pt-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2">
                  <span>Precision Slider (80% — 130%):</span>
                  <button
                    onClick={() => setFontScale(100)}
                    className="text-[11px] text-accent font-bold hover:underline cursor-pointer"
                  >
                    Reset to 100%
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400 font-bold font-mono">80%</span>
                  <input
                    type="range"
                    min="80"
                    max="130"
                    step="0.5"
                    value={settings.fontScale}
                    onChange={(e) => setFontScale(Number(e.target.value))}
                    className="flex-1 h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-accent"
                  />
                  <span className="text-xs text-slate-400 font-bold font-mono">130%</span>
                </div>
              </div>
            </div>

            {/* Section 3: AG-Grid Table Typography & Density */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-slate-800 shadow-2xs space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <Table size={18} />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Data Grid & Table Density
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Controls row height, padding, and font size across all report tables
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-lg border border-emerald-200/60 dark:border-emerald-800/60">
                  {activeTableFont.fontSize}px cell text
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(Object.keys(TABLE_FONT_SIZES) as ("small" | "medium" | "large")[]).map((key) => {
                  const opt = TABLE_FONT_SIZES[key];
                  const isSelected = settings.tableFontSize === key;
                  return (
                    <button
                      key={key}
                      onClick={() => {
                        setTableFontSize(key);
                        showToast(`Table density set to ${opt.label}`);
                      }}
                      className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30 ring-2 ring-emerald-500/30 shadow-xs"
                          : "border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/40 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {opt.label}
                        </span>
                        {isSelected && (
                          <Check size={12} className="text-emerald-600 dark:text-emerald-400 stroke-[3]" />
                        )}
                      </div>
                      <div className="mt-2 text-[10px] text-slate-500 dark:text-slate-400 space-y-0.5 font-mono">
                        <div>Row Height: {opt.rowHeight}px</div>
                        <div>Header: {opt.headerHeight}px</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 4: Visual Theme & Accent Colors */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-slate-800 shadow-2xs space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
                    <Palette size={18} />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Theme Mode & Brand Accent
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Switch light/dark modes and pick your primary enterprise accent
                    </p>
                  </div>
                </div>
              </div>

              {/* Theme Mode selector */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: "light", label: "Light", icon: Sun },
                  { id: "dark", label: "Dark", icon: Moon },
                  { id: "system", label: "System", icon: Laptop },
                ].map(({ id, label, icon: Icon }) => {
                  const isSelected = settings.themeMode === id;
                  return (
                    <button
                      key={id}
                      onClick={() => {
                        setThemeMode(id as "light" | "dark" | "system");
                        showToast(`Theme switched to ${label} mode`);
                      }}
                      className={`flex items-center justify-center gap-2 py-3 rounded-2xl border text-xs font-bold transition-all cursor-pointer ${
                        isSelected
                          ? "border-accent bg-accent/10 text-accent dark:text-white font-extrabold shadow-2xs ring-2 ring-accent/30"
                          : "border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/40 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      <Icon size={15} />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Accent Color Palettes */}
              <div className="pt-2">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block mb-2.5">
                  Primary Brand Accent:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {ACCENT_COLORS.map((color) => {
                    const isSelected = settings.accentColorId === color.id;
                    return (
                      <button
                        key={color.id}
                        onClick={() => {
                          setAccentColor(color.id);
                          showToast(`Accent color updated to ${color.name}`);
                        }}
                        className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? "border-slate-400 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 ring-2 ring-slate-300 dark:ring-slate-700 shadow-xs"
                            : "border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-850"
                        }`}
                      >
                        <span
                          className="h-5 w-5 rounded-lg shrink-0 shadow-2xs border border-black/10"
                          style={{ backgroundColor: color.primary }}
                        />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                          {color.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Live Interactive Preview Playground (5 cols) */}
          <div className="xl:col-span-5 space-y-3">
            <div className="sticky top-2 space-y-3">
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-slate-800 shadow-2xs space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <Eye size={16} />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Live Component Preview
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Updates instantly as settings change
                      </p>
                    </div>
                  </div>
                  <span className="text-[9px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200/50 dark:border-emerald-800/50">
                    Real-time
                  </span>
                </div>

                {/* Sample 1: Typography Hierarchy */}
                <div className="space-y-2 p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800">
                  <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider block">
                    Typography Hierarchy
                  </span>
                  <div className="space-y-1">
                    <h1 className="text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
                      Executive Dashboard
                    </h1>
                    <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      Quarterly Stock Ledger Performance
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Rendered using{" "}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {activeFont.name}
                      </strong>{" "}
                      scaled at{" "}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {settings.fontScale}%
                      </strong>
                      .
                    </p>
                  </div>
                </div>

                {/* Sample 2: Metric KPI Card */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-white to-slate-50 dark:from-[#11192e] dark:to-[#0c1222] border border-slate-200 dark:border-slate-750 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Total Enterprise Turnover
                    </span>
                    <span className="flex items-center gap-1 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full">
                      <TrendingUp size={10} />
                      <span>+14.8%</span>
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                      ₹ 18,45,920
                    </span>
                    <span className="text-xs text-slate-400 font-medium">INR</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: "72%", backgroundColor: activeAccent.primary }}
                    />
                  </div>
                </div>

                {/* Sample 3: Sample Grid Table Row */}
                <div className="space-y-1.5 p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800">
                  <div className="flex items-center justify-between text-[9px] font-black uppercase text-slate-400 tracking-wider">
                    <span>AG-Grid Row Simulation</span>
                    <span className="font-mono">{activeTableFont.fontSize}px / {activeTableFont.rowHeight}px</span>
                  </div>
                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-xs">
                    <div
                      className="flex items-center px-3 font-extrabold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700"
                      style={{ height: `${activeTableFont.headerHeight - 4}px` }}
                    >
                      <span className="w-1/3">Item Code</span>
                      <span className="w-1/3">Category</span>
                      <span className="w-1/3 text-right">In Stock</span>
                    </div>
                    <div
                      className="flex items-center px-3 text-slate-700 dark:text-slate-300 border-b border-slate-100 dark:border-slate-800/60 bg-white dark:bg-[#0f172a]"
                      style={{
                        height: `${activeTableFont.rowHeight - 4}px`,
                        fontSize: `${activeTableFont.fontSize}px`,
                      }}
                    >
                      <span className="w-1/3 font-semibold font-mono">SKU-99214</span>
                      <span className="w-1/3 truncate">Mens Apparel</span>
                      <span className="w-1/3 text-right font-bold font-mono text-emerald-600 dark:text-emerald-400">
                        1,420 pcs
                      </span>
                    </div>
                    <div
                      className="flex items-center px-3 text-slate-700 dark:text-slate-300 bg-slate-50/80 dark:bg-[#131d31]"
                      style={{
                        height: `${activeTableFont.rowHeight - 4}px`,
                        fontSize: `${activeTableFont.fontSize}px`,
                      }}
                    >
                      <span className="w-1/3 font-semibold font-mono">SKU-88301</span>
                      <span className="w-1/3 truncate">Footwear & Bags</span>
                      <span className="w-1/3 text-right font-bold font-mono text-amber-600 dark:text-amber-400">
                        340 pcs
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sample 4: Interactive Buttons & Controls */}
                <div className="space-y-2">
                  <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider block">
                    Interactive Controls
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white shadow-2xs cursor-pointer hover:opacity-90 transition-opacity"
                      style={{ backgroundColor: activeAccent.primary }}
                    >
                      Primary Action
                    </button>
                    <button className="px-3.5 py-1.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors cursor-pointer">
                      Secondary Outline
                    </button>
                    <span className="px-3 py-1 rounded-full text-[10px] font-extrabold bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
                      Active Filter Pill
                    </span>
                  </div>
                </div>
              </div>

              {/* Architecture Info Box */}
              <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40 text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-blue-900 dark:text-blue-300">
                  <ShieldCheck size={14} className="text-accent" />
                  <span>Persistent State Architecture</span>
                </div>
                <p className="text-[11px] text-blue-800/80 dark:text-blue-300/80 leading-relaxed">
                  All typography and design settings are bound to global CSS variables and persist automatically across page reloads and user sessions in localStorage.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
