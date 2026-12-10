import { Loader2 } from "lucide-react";

interface ErpLoaderProps {
  message?: string;
  subMessage?: string;
  variant?: "page" | "section" | "overlay" | "inline";
  size?: number;
  className?: string;
}

export default function ErpLoader({
  message = "Loading...",
  subMessage,
  variant = "section",
  size,
  className = "",
}: ErpLoaderProps) {
  const iconSize = size ?? (variant === "inline" ? 13 : 22);

  if (variant === "inline") {
    return (
      <span className={`inline-flex items-center gap-1.5 ${className}`}>
        <Loader2
          size={iconSize}
          className="animate-spin text-[#0d6b8b] dark:text-sky-400 shrink-0"
        />
        {message && (
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {message}
          </span>
        )}
      </span>
    );
  }

  const containerClass =
    variant === "page"
      ? "flex-1 h-full min-h-[240px] w-full flex flex-col items-center justify-center bg-white dark:bg-[#070a13] gap-2.5"
      : variant === "overlay"
        ? "absolute inset-0 z-20 bg-white/75 dark:bg-[#070a13]/75 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2.5"
        : "flex-1 min-h-[160px] w-full flex flex-col items-center justify-center py-10 px-4 gap-2.5";

  return (
    <div className={`${containerClass} ${className}`}>
      <Loader2
        size={iconSize}
        className="animate-spin text-[#0d6b8b] dark:text-sky-400 shrink-0"
      />
      {message && (
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 text-center">
          {message}
        </span>
      )}
      {subMessage && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-sm text-center">
          {subMessage}
        </p>
      )}
    </div>
  );
}
