import React from "react";

interface Props {
  title: string;
  count?: number;
  value?: string | number;
  icon: React.ReactNode;
  color?: "blue" | "indigo" | "emerald" | "violet";
  prefix?: string;
}

const MetricCard: React.FC<Props> = ({
  title,
  count,
  value,
  icon,
  color = "blue",
  prefix = "",
}) => {
  const colorClasses = {
    blue: "border-t-blue-500 hover:border-blue-500/30",
    indigo: "border-t-indigo-500 hover:border-indigo-500/30",
    emerald: "border-t-emerald-500 hover:border-emerald-500/30",
    violet: "border-t-violet-500 hover:border-violet-500/30",
  };

  const iconColorClasses = {
    blue: "bg-blue-50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400 border-blue-100/50 dark:border-blue-900/40",
    indigo:
      "bg-indigo-50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 border-indigo-100/50 dark:border-indigo-900/40",
    emerald:
      "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 border-emerald-100/50 dark:border-emerald-900/40",
    violet:
      "bg-violet-50 dark:bg-violet-950/20 text-violet-600 dark:text-violet-400 border-violet-100/50 dark:border-violet-900/40",
  };

  const displayVal =
    value !== undefined
      ? value
      : (count ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 });

  return (
    <div
      className={`bg-white dark:bg-[#0a0f1d] p-4 rounded-xl border border-slate-200/85 dark:border-slate-800/80 border-t-2 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-305 group flex items-center justify-between ${colorClasses[color]}`}
    >
      <div className="space-y-1">
        <span className="text-[9px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest block">
          {title}
        </span>
        <h3 className="text-lg font-black text-slate-900 dark:text-white leading-none">
          {prefix}
          {displayVal}
        </h3>
      </div>
      <div
        className={`h-9 w-9 flex-shrink-0 rounded-lg flex items-center justify-center group-hover:scale-108 transition-transform shadow-3xs ${iconColorClasses[color]}`}
      >
        {icon}
      </div>
    </div>
  );
};

export default MetricCard;
