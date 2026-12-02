import React from "react";

export interface PercentageLoaderProps {
  /** The current progress percentage (0-100) */
  percentage: number;
  /** Optional label text to display above the progress bar */
  label?: string;
  /** Additional container classes */
  className?: string;
}

const PercentageLoader: React.FC<PercentageLoaderProps> = ({
  percentage,
  label = "Loading...",
  className = "",
}) => {
  // Ensure percentage stays strictly between 0 and 100
  const clampedPercentage = Math.min(Math.max(Math.round(percentage), 0), 100);

  return (
    <div className={`w-full ${className}`}>
      <div className="mb-1 flex items-center justify-between text-sm text-slate-700 dark:text-slate-300 font-semibold">
        <span>{label}</span>
        <span className="font-bold tabular-nums">{clampedPercentage}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <div
          className="h-full rounded-full bg-primary transition-all duration-300 ease-out"
          style={{ width: `${clampedPercentage}%` }}
        />
      </div>
    </div>
  );
};

export default PercentageLoader;
