import { useState } from "react";

interface AreaChartProps {
  trend: { statusDate: string; salesValue: number }[];
  color?: string;
  isDark?: boolean;
}

export function AreaChart({
  trend,
  color = "#3b82f6",
  isDark = false,
}: AreaChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (trend.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-slate-400 font-medium text-xs">
        No sales trend records found
      </div>
    );
  }

  const margin = { top: 20, right: 15, bottom: 25, left: 55 };
  const width = 800;
  const height = 220;

  const maxVal = Math.max(...trend.map((t) => t.salesValue), 1);
  const minVal = 0;
  const range = maxVal - minVal;

  const getX = (idx: number) => {
    return (
      margin.left +
      (idx / (trend.length - 1)) * (width - margin.left - margin.right)
    );
  };

  const getY = (val: number) => {
    return (
      height -
      margin.bottom -
      ((val - minVal) / range) * (height - margin.top - margin.bottom)
    );
  };

  const points = trend.map((t, idx) => ({
    x: getX(idx),
    y: getY(t.salesValue),
  }));

  const pathD =
    points.length > 0
      ? `M ${points[0].x},${points[0].y} ` +
        points
          .slice(1)
          .map((p) => `L ${p.x},${p.y}`)
          .join(" ")
      : "";

  const fillD =
    points.length > 0
      ? `${pathD} L ${points[points.length - 1].x},${height - margin.bottom} L ${points[0].x},${height - margin.bottom} Z`
      : "";

  const yTicks = [maxVal, maxVal * 0.75, maxVal * 0.5, maxVal * 0.25, 0];

  return (
    <div className="relative w-full h-full">
      <svg
        className="w-full h-full overflow-visible"
        viewBox={`0 0 ${width} ${height}`}
      >
        <defs>
          <linearGradient id="area-gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.22} />
            <stop offset="100%" stopColor={color} stopOpacity={0.0} />
          </linearGradient>
          <filter id="neon-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0"
              dy="4"
              stdDeviation="4"
              floodColor={color}
              floodOpacity="0.35"
            />
          </filter>
        </defs>

        {/* Y Axis Grid Lines */}
        {yTicks.map((val, idx) => {
          const y = getY(val);
          return (
            <line
              key={idx}
              x1={margin.left}
              y1={y}
              x2={width - margin.right}
              y2={y}
              stroke={isDark ? "#334155" : "#f1f5f9"}
              strokeWidth={1}
            />
          );
        })}

        {/* Area Path */}
        <path d={fillD} fill="url(#area-gradient)" />

        {/* Line Path */}
        <path
          d={pathD}
          fill="none"
          stroke={color}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#neon-glow)"
        />

        {/* Interactive Dots & Hover Anchors */}
        {points.map((pt, idx) => {
          const isHovered = hoveredIdx === idx;
          return (
            <g key={idx}>
              {/* Vertical Guide Line */}
              {isHovered && (
                <line
                  x1={pt.x}
                  y1={margin.top}
                  x2={pt.x}
                  y2={height - margin.bottom}
                  stroke={color}
                  strokeWidth={1.5}
                  strokeDasharray="4,4"
                  className="opacity-55"
                />
              )}

              {/* Data Point Dot */}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 5.5 : 4}
                className="transition-all duration-155"
                fill={isHovered ? color : "#ffffff"}
                stroke={color}
                strokeWidth={2.2}
              />

              {/* Invisible Hover Hitbox */}
              <rect
                x={pt.x - 15}
                y={margin.top}
                width={30}
                height={height - margin.top - margin.bottom}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            </g>
          );
        })}

        {/* Y Axis Labels */}
        {yTicks.map((val, idx) => {
          const y = getY(val);
          return (
            <text
              key={idx}
              x={margin.left - 10}
              y={y + 3.5}
              textAnchor="end"
              className="text-[9px] font-semibold fill-slate-400 dark:fill-slate-500 font-sans"
            >
              ₹
              {val.toLocaleString(undefined, {
                maximumFractionDigits: 0,
                notation: "compact",
              })}
            </text>
          );
        })}

        {/* X Axis Labels */}
        {trend.map((t, idx) => {
          // Render label only for every Nth item or end items to avoid clutter
          const showLabel =
            idx === 0 ||
            idx === trend.length - 1 ||
            (trend.length > 5 && idx === Math.floor(trend.length / 2));
          if (!showLabel) return null;
          const x = getX(idx);
          return (
            <text
              key={idx}
              x={x}
              y={height - 8}
              textAnchor={
                idx === 0
                  ? "start"
                  : idx === trend.length - 1
                    ? "end"
                    : "middle"
              }
              className="text-[9px] font-semibold fill-slate-400 dark:fill-slate-500 font-sans"
            >
              {new Date(t.statusDate).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </text>
          );
        })}
      </svg>

      {/* Floating Tooltip HTML Overlay */}
      {hoveredIdx !== null && trend[hoveredIdx] && (
        <div
          className="absolute z-10 p-2.5 rounded-xl shadow-xl border text-left bg-white/95 dark:bg-slate-900/95 border-slate-200/90 dark:border-slate-800 backdrop-blur-md transition-all duration-100 ease-out"
          style={{
            left: `${getX(hoveredIdx) + 12}px`,
            top: `${getY(trend[hoveredIdx].salesValue) - 50}px`,
            transform:
              getX(hoveredIdx) > width - 150
                ? "translateX(-110%)"
                : "none",
          }}
        >
          <div className="text-[9px] text-slate-400 dark:text-slate-400 font-black uppercase tracking-wider leading-none">
            {new Date(trend[hoveredIdx].statusDate).toLocaleDateString(
              undefined,
              {
                weekday: "short",
                month: "short",
                day: "numeric",
                year: "numeric",
              },
            )}
          </div>
          <div className="text-xs font-black text-slate-900 dark:text-slate-50 mt-1">
            ₹
            {trend[hoveredIdx].salesValue.toLocaleString(undefined, {
              maximumFractionDigits: 0,
            })}
          </div>
        </div>
      )}
    </div>
  );
}
