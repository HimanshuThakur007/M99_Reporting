import LoginForm from "../components/LoginForm";
import M99Logo from "../../../assets/images/M_LOGO.png";
import { TrendingUp, ShieldCheck } from "lucide-react";

export default function Login() {
  return (
    <div className="flex min-h-screen w-full font-sans bg-slate-50 dark:bg-[#070a13] overflow-hidden relative">
      
      {/* Background Decorative Drifting Spheres */}
      <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] rounded-full bg-primary/10 blur-[120px] animate-drift-slow pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-20%] w-[60%] h-[60%] rounded-full bg-primary/10 blur-[120px] animate-drift-medium pointer-events-none" />

      {/* Left side: Premium branding, stats & artwork (Hidden on mobile) */}
      <div className="relative hidden w-1/2 flex-col justify-between p-12 text-slate-800 dark:text-slate-100 lg:flex xl:w-[60%] overflow-hidden border-r border-slate-200/60 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 backdrop-blur-md">
        
        {/* Top: Brand Header */}
        <div className="relative z-10 flex items-center gap-3">
          <img
            src={M99Logo}
            alt="Enterprise Reporting Logo"
            className="h-9 w-auto object-contain filter drop-shadow-[0_2px_8px_rgba(59,130,246,0.1)] hover:scale-103 transition-transform"
          />
        </div>

        {/* Mock Live Analytics Showcase in Center */}
        <div className="relative z-10 my-auto w-full max-w-md mx-auto space-y-8 animate-fadeIn">
          <div className="space-y-4">
            <h1 className="text-4xl font-black tracking-tight text-slate-900 dark:text-white leading-tight md:text-5xl">
              Derive precision <br />
              <span className="text-primary">
                business intelligence
              </span>.
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
              Access secure, automated reporting dashboards and derive real-time insights from your operational database stream.
            </p>
          </div>

          {/* Floating Glassmorphic mock card */}
          <div className="bg-white/70 dark:bg-[#0d1424]/80 glass-panel rounded-2xl p-5.5 shadow-2xl border border-slate-200/60 dark:border-slate-800 relative overflow-hidden group hover:translate-y-[-2px] transition-all duration-300">
            <div className="absolute top-0 left-0 w-full h-0.5 bg-primary" />
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[9px] font-black text-slate-450 dark:text-slate-400 uppercase tracking-widest">
                  Live Operations Stream
                </span>
              </div>
              <span className="text-[8.5px] font-black text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded uppercase tracking-wider">
                Sync Active
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="space-y-1">
                <span className="text-[9.5px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">Total Asset Value</span>
                <span className="text-xl font-black text-slate-800 dark:text-white tracking-tight leading-none block">₹8.49 Cr</span>
              </div>
              <div className="space-y-1">
                <span className="text-[9.5px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">Daily Turnover</span>
                <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight leading-none block">₹36.8L</span>
              </div>
            </div>

            {/* Simulated Data Wave */}
            <div className="h-10 flex items-end gap-1.5 pt-1">
              <div className="w-full bg-primary/20 rounded-t-sm h-[35%] group-hover:h-[45%] transition-all duration-500" />
              <div className="w-full bg-primary/40 rounded-t-sm h-[55%] group-hover:h-[65%] transition-all duration-500" />
              <div className="w-full bg-primary/30 rounded-t-sm h-[42%] group-hover:h-[52%] transition-all duration-500" />
              <div className="w-full bg-primary/60 rounded-t-sm h-[75%] group-hover:h-[85%] transition-all duration-500" />
              <div className="w-full bg-primary/80 rounded-t-sm h-[90%] group-hover:h-[100%] transition-all duration-500" />
              <div className="w-full bg-primary/50 rounded-t-sm h-[60%] group-hover:h-[70%] transition-all duration-500" />
              <div className="w-full bg-primary/30 rounded-t-sm h-[40%] group-hover:h-[50%] transition-all duration-500" />
            </div>
          </div>

          {/* Quick Info Grid */}
          <div className="grid grid-cols-2 gap-6 pt-2">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20 shadow-3xs">
                <TrendingUp size={16} />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-700 dark:text-slate-200 uppercase tracking-wider">Real-time Metrics</h4>
                <p className="text-[10.5px] text-slate-450 dark:text-slate-400 mt-1 leading-normal font-medium">Instantly aggregated branch KPIs</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800 shadow-3xs">
                <ShieldCheck size={16} />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-700 dark:text-slate-200 uppercase tracking-wider">Secure Audit</h4>
                <p className="text-[10.5px] text-slate-455 dark:text-slate-400 mt-1 leading-normal font-medium">Prisma database level queries</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="relative z-10 text-[10px] font-bold text-slate-450 dark:text-slate-500 uppercase tracking-widest">
          &copy; {new Date().getFullYear()} Market99. All rights reserved.
        </div>
      </div>

      {/* Right side: Login Form */}
      <div className="flex w-full flex-col justify-between p-6 sm:p-12 lg:w-1/2 xl:w-[40%] bg-white/40 dark:bg-[#070a13]/80 backdrop-blur-md relative z-10">
        
        {/* Header visible on mobile only */}
        <div className="flex items-center justify-between lg:hidden border-b border-slate-200 dark:border-slate-800 pb-4">
          <img
            src={M99Logo}
            alt="Enterprise Reporting Logo"
            className="h-8 w-auto object-contain filter drop-shadow-[0_2px_8px_rgba(59,130,246,0.05)]"
          />
          <span className="text-[9px] font-black tracking-widest text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-lg">
            Analytics Portal
          </span>
        </div>

        <div className="my-auto mx-auto w-full max-w-sm space-y-6 py-12">
          {/* Form Header */}
          <div className="space-y-1.5 text-center sm:text-left">
            <h2 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Enterprise Login
            </h2>
            <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              AUTHORIZED REPORTING DECK ACCESS
            </p>
          </div>

          <div className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424] p-6 sm:p-8 shadow-2xl relative overflow-hidden">
            {/* Glowing Accent Border at top */}
            <div className="absolute top-0 left-0 h-[2px] w-full bg-primary" />
            <LoginForm />
          </div>

          <div className="text-center">
            <a
              href="#"
              className="text-xs font-extrabold text-primary hover:underline transition-colors uppercase tracking-wider"
            >
              Reset Terminal Access?
            </a>
          </div>
        </div>

        {/* Desktop Admin disclaimer */}
        <div className="text-center text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider sm:text-left pt-6">
          Protected System. IP address monitored under security logs.
        </div>
      </div>
    </div>
  );
}
