import {
  Database,
  ShieldCheck,
  BarChart3,
  Boxes,
  Target,
  Sun,
  Moon,
  Lock,
  Activity,
  Layers,
} from "lucide-react";
import LoginForm from "../components/LoginForm";
import M99Logo from "../../../assets/images/M_LOGO.png";
import { useTheme } from "../../../context/ThemeContext";

export default function Login() {
  const { isDark, setThemeMode } = useTheme();
  const currentYear = new Date().getFullYear();

  return (
    <div className="relative flex flex-col h-screen w-full font-sans bg-slate-100 dark:bg-[#050912] overflow-hidden select-none">
      {/* Subtle Architectural ERP Grid & Ambient Teal Glow */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.35] dark:opacity-[0.18]"
        style={{
          backgroundImage:
            "radial-gradient(#0d6b8b 0.75px, transparent 0.75px)",
          backgroundSize: "20px 20px",
        }}
      />
      <div className="absolute -top-32 -left-32 w-[480px] h-[480px] rounded-full bg-[#0d6b8b]/18 dark:bg-[#0d6b8b]/25 blur-[110px] pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-[480px] h-[480px] rounded-full bg-amber-400/10 dark:bg-sky-500/15 blur-[110px] pointer-events-none" />

      {/* Top ERP Header Bar */}
      <header className="h-10 shrink-0 flex items-center justify-between bg-[#0d6b8b] dark:bg-[#094a61] text-white border-b border-[#084e66] relative z-20 shadow-sm">
        <div className="flex items-center h-full">
          <div className="h-full px-2 py-1 flex items-center justify-center bg-[#084e66] dark:bg-[#063647] border-r border-white/10">
            <img
              src={M99Logo}
              alt="Market99 Logo"
              className="h-full w-auto object-contain rounded-[2px]"
            />
          </div>
          <span className="px-3 text-xs sm:text-[13px] font-extrabold tracking-tight">
            Market99 Enterprise Reporting Portal
          </span>
        </div>

        <div className="flex items-center gap-2 pr-3">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-black/20 text-[10px] font-semibold text-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <Database size={10} />
            <span>MSSQL Ready</span>
          </span>
          <button
            type="button"
            onClick={() => setThemeMode(isDark ? "light" : "dark")}
            className="h-7 w-7 rounded hover:bg-white/15 flex items-center justify-center text-white cursor-pointer transition-colors"
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {isDark ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>
      </header>

      {/* Main Centered ERP Sign-In Window */}
      <main className="flex-1 flex items-center justify-center p-4 overflow-y-auto relative z-10">
        <div className="w-full max-w-4xl rounded-[5px] border border-slate-300/90 dark:border-slate-700/80 bg-white dark:bg-[#0b1120] shadow-[0_24px_60px_rgba(15,23,42,0.16)] dark:shadow-[0_24px_70px_rgba(0,0,0,0.65)] overflow-hidden grid grid-cols-1 md:grid-cols-12 relative">
          {/* Top Market99 Accent Line */}
          <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#0d6b8b] via-[#feed00] to-[#0d6b8b] z-20" />

          {/* Left ERP Showcase Panel */}
          <div className="md:col-span-6 bg-gradient-to-br from-[#163344] via-[#122b3a] to-[#0a3f54] text-white p-7 flex flex-col justify-between relative overflow-hidden border-b md:border-b-0 md:border-r border-[#0e222e]">
            {/* Subtle decorative glow inside dark panel */}
            <div className="absolute -right-16 -top-16 w-52 h-52 rounded-full bg-[#0d6b8b]/30 blur-3xl pointer-events-none" />

            <div className="space-y-5 relative z-10">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] bg-white/10 border border-white/15 text-[10px] font-bold uppercase tracking-wider text-[#feed00]">
                  <Lock size={10} />
                  <span>Unified Reporting Suite</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                  <Activity size={11} />
                  <span>Live Sync</span>
                </span>
              </div>

              <div>
                <h1 className="text-2xl font-black tracking-tight text-white leading-tight">
                  Market99{" "}
                  <span className="text-[#feed00]">Business Intelligence</span>
                </h1>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  High-density desktop analytics workspace for branch inventory,
                  daily margins, procurement tracking, and store targets.
                </p>
              </div>

              {/* Mini ERP Telemetry Strip */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="bg-black/20 border border-white/10 rounded-[3px] px-2.5 py-2">
                  <div className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">
                    Reports
                  </div>
                  <div className="text-sm font-extrabold text-white mt-0.5">
                    30+ Live
                  </div>
                </div>
                <div className="bg-black/20 border border-white/10 rounded-[3px] px-2.5 py-2">
                  <div className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">
                    Engine
                  </div>
                  <div className="text-sm font-extrabold text-sky-300 mt-0.5">
                    MSSQL
                  </div>
                </div>
                <div className="bg-black/20 border border-white/10 rounded-[3px] px-2.5 py-2">
                  <div className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">
                    Export
                  </div>
                  <div className="text-sm font-extrabold text-emerald-300 mt-0.5">
                    XLSX
                  </div>
                </div>
              </div>

              {/* Module Highlights */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center gap-2.5 text-[11.5px] text-slate-200">
                  <Boxes size={14} className="text-sky-300 shrink-0" />
                  <span>Stock Ledger, Closing Stock &amp; PO Tracking</span>
                </div>
                <div className="flex items-center gap-2.5 text-[11.5px] text-slate-200">
                  <BarChart3 size={14} className="text-[#feed00] shrink-0" />
                  <span>Daily Margin &amp; Vendor Growth Analytics</span>
                </div>
                <div className="flex items-center gap-2.5 text-[11.5px] text-slate-200">
                  <Target size={14} className="text-emerald-300 shrink-0" />
                  <span>Department &amp; Store Target Achievement</span>
                </div>
                <div className="flex items-center gap-2.5 text-[11.5px] text-slate-200">
                  <Layers size={14} className="text-sky-300 shrink-0" />
                  <span>Price Range &amp; Import-Local Contribution</span>
                </div>
              </div>
            </div>

            <div className="pt-5 mt-5 border-t border-white/10 text-[10px] text-slate-300/80 flex items-center justify-between relative z-10">
              <span className="flex items-center gap-1.5">
                <ShieldCheck size={12} className="text-emerald-400" />
                <span>Session Year {currentYear}</span>
              </span>
              <span className="font-semibold text-white">Market99 Pvt. Ltd.</span>
            </div>
          </div>

          {/* Right Sign-In Form Panel */}
          <div className="md:col-span-6 p-7 sm:p-9 flex flex-col justify-between bg-white dark:bg-[#0b1120]">
            <div>
              <div className="flex items-center justify-between pb-4 mb-6 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
                    Operator Sign In
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Authenticate to open your reporting session.
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-[3px] bg-[#0d6b8b]/10 text-[#0d6b8b] dark:bg-sky-500/15 dark:text-sky-300 border border-[#0d6b8b]/20 text-[9.5px] font-extrabold uppercase tracking-wider">
                  Secure
                </span>
              </div>

              <LoginForm />
            </div>

            <div className="mt-6 pt-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500">
              <span>Protected Reporting Portal</span>
              <span className="font-semibold text-slate-500 dark:text-slate-400">
                Authorized Personnel Only
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom ERP Status Bar */}
      <footer className="h-6 shrink-0 flex items-center justify-between px-3 bg-slate-100 dark:bg-[#0b1120] border-t border-slate-300/80 dark:border-slate-800 text-[10px] text-slate-600 dark:text-slate-400 relative z-20">
        <span className="font-medium">
          &copy; {currentYear} Market99. All rights reserved.
        </span>
        <span className="font-mono text-[9.5px]">Reporting Portal Authentication</span>
      </footer>
    </div>
  );
}
