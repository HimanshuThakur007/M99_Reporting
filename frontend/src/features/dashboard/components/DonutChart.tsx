import { useState } from "react";

interface DonutChartProps {
  categories: { category: string; salesValue: number }[];
  isDark?: boolean;
}

export function DonutChart({
  categories,
  isDark: _isDark = false,
}: DonutChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (categories.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-slate-400 font-medium text-xs">
        No category division records found
      </div>
    );
  }

  const totalSales = categories.reduce((sum, c) => sum + c.salesValue, 0);

  // Modern corporate colors
  const COLORS = [
    "#3b82f6",
    "#6366f1",
    "#8b5cf6",
    "#a855f7",
    "#ec4899",
    "#f43f5e",
    "#10b981",
    "#f59e0b",
  ];

  let accumulatedAngle = 0;
  const radius = 50;
  const strokeWidth = 14;
  const center = 60;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="w-full min-w-0 flex flex-col xl:flex-row items-center justify-between gap-3 py-1">
      {/* SVG Donut */}
      <div className="relative w-28 h-28 xl:w-32 xl:h-32 shrink-0">
        <svg
          className="w-full h-full transform -rotate-90 select-none overflow-visible"
          viewBox="0 0 120 120"
        >
          <defs>
            <filter
              id="donut-glow"
              x="-20%"
              y="-20%"
              width="140%"
              height="140%"
            >
              <feDropShadow
                dx="0"
                dy="0"
                stdDeviation="2.5"
                floodColor="#3b82f6"
                floodOpacity="0.4"
              />
            </filter>
          </defs>
          {categories.map((cat, idx) => {
            const percentage = cat.salesValue / (totalSales || 1);
            const strokeLength = percentage * circumference;
            const strokeOffset =
              circumference - strokeLength + accumulatedAngle;
            accumulatedAngle -= strokeLength;

            const isHovered = hoveredIdx === idx;

            return (
              <circle
                key={cat.category}
                cx={center}
                cy={center}
                r={radius}
                fill="transparent"
                stroke={COLORS[idx % COLORS.length]}
                strokeWidth={isHovered ? strokeWidth + 2 : strokeWidth}
                strokeDasharray={`${strokeLength} ${circumference}`}
                strokeDashoffset={strokeOffset}
                strokeLinecap="round"
                filter={isHovered ? "url(#donut-glow)" : undefined}
                className="transition-all duration-200 cursor-pointer origin-center"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </svg>

        {/* Center label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center p-2">
          {hoveredIdx !== null ? (
            <>
              <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none truncate max-w-[80px]">
                {categories[hoveredIdx].category}
              </span>
              <span className="text-xs font-black text-slate-900 dark:text-slate-100 mt-1 leading-none">
                {(
                  (categories[hoveredIdx].salesValue / (totalSales || 1)) *
                  100
                ).toFixed(1)}
                %
              </span>
            </>
          ) : (
            <>
              <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
                Distribution
              </span>
              <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 mt-1 leading-none truncate max-w-[90px]">
                {categories[0]?.category || "-"}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Legend Column */}
      <div className="flex-1 min-w-0 space-y-1 max-h-[200px] overflow-y-auto w-full pr-1">
        {categories.slice(0, 8).map((cat, idx) => {
          const percent = (cat.salesValue / (totalSales || 1)) * 100;
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={cat.category}
              className={`flex items-center justify-between text-[10px] p-1.5 rounded-lg border transition-all duration-155 ${
                isHovered
                  ? "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800/80 translate-x-1"
                  : "bg-transparent border-transparent"
              }`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <div className="flex items-center gap-1.5 min-w-0 flex-1 mr-2">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                />
                <span className="font-bold text-slate-600 dark:text-slate-300 truncate">
                  {cat.category}
                </span>
              </div>
              <div className="text-right shrink-0">
                <span className="font-black text-slate-800 dark:text-slate-200 block leading-none">
                  ₹
                  {cat.salesValue.toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}
                </span>
                <span className="text-[8px] font-semibold text-slate-400 dark:text-slate-500 block mt-0.5">
                  {percent.toFixed(1)}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
