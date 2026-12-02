import React, { useState, useMemo } from "react";
import { 
  Package, 
  MapPin, 
  ChevronDown, 
  ChevronRight, 
  ArrowUpRight, 
  Loader2, 
  Award, 
  Activity, 
  AlertTriangle, 
  XCircle 
} from "lucide-react";

interface Props {
  data: any[];
  totalLoaded?: number;
  type: "branch-summary" | "department-summary" | "category-summary" | "monthly-sale-report";
  onLoadMore?: () => void;
  isLoadingMore?: boolean;
  onCardDoubleClick?: (item: any) => void;
}

export default function SummaryBands({ 
  data, 
  totalLoaded, 
  type, 
  onLoadMore, 
  isLoadingMore = false, 
  onCardDoubleClick 
}: Props) {
  const [expandedBands, setExpandedBands] = useState<Record<string, boolean>>({
    excellent: true,
    good: true,
    slow: true,
    inactive: true,
  });

  const toggleBand = (bandKey: string) => {
    setExpandedBands((prev) => ({
      ...prev,
      [bandKey]: !prev[bandKey],
    }));
  };

  // Helper to format values
  const formatCurrency = (val: number) => {
    return `₹${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatQty = (val: number) => {
    return val.toLocaleString();
  };

  const getCardHeader = (item: any) => {
    if (type === "branch-summary") {
      return {
        title: item.branchName || `Branch ${item.locationId}`,
        subtitle: `Loc ID: ${item.locationId}`,
        badge: item.city && item.city !== "NULL" ? `${item.city}, ${item.state || ""}` : item.state !== "NULL" ? item.state : null,
        canDrillDown: true,
      };
    }
    if (type === "department-summary") {
      return {
        title: item.department || "Unspecified Department",
        subtitle: "Department Summary",
        badge: null,
        canDrillDown: false,
      };
    }
    if (type === "monthly-sale-report") {
      return {
        title: item.Item_Det_Code || item.Department || "Monthly Sale Record",
        subtitle: `${item.Category || item.Department || ""} ${item.Sub_category ? "• " + item.Sub_category : ""}`,
        badge: item.Branch_Code ? `Branch ${item.Branch_Code}` : null,
        canDrillDown: false,
      };
    }
    return {
      title: item.category || "Unspecified Category",
      subtitle: "Category Summary",
      badge: null,
      canDrillDown: false,
    };
  };

  // Group items by Sell-Through Rate (STR) performance bands
  const bands = useMemo(() => {
    const excellent: any[] = []; // STR >= 50%
    const good: any[] = [];      // 20% <= STR < 50%
    const slow: any[] = [];      // 0.1% <= STR < 20%
    const inactive: any[] = [];  // STR = 0% or no stock

    data.forEach((item) => {
      const opStock = Number(item.totalOpeningStock ?? item.Opening ?? item.opening ?? 0);
      const saleQty = Number(item.totalSaleQty ?? item.SaleQty ?? item.sale_qty ?? 0);
      const str = opStock > 0 ? (saleQty / opStock) * 100 : 0;

      if (opStock === 0 && saleQty === 0) {
        inactive.push({ ...item, str: 0 });
      } else if (str >= 50) {
        excellent.push({ ...item, str });
      } else if (str >= 20) {
        good.push({ ...item, str });
      } else if (str > 0) {
        slow.push({ ...item, str });
      } else {
        inactive.push({ ...item, str: 0 });
      }
    });

    return [
      {
        key: "excellent",
        name: "Top Performers (STR >= 50%)",
        description: "High stock turnover, high demand channels.",
        items: excellent,
        colorClass: "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300",
        badgeClass: "bg-emerald-500 text-white",
        icon: <Award size={16} className="text-emerald-500" />,
      },
      {
        key: "good",
        name: "Healthy Turnover (20% - 50%)",
        description: "Optimal turnover matching inventory speeds.",
        items: good,
        colorClass: "bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300",
        badgeClass: "bg-indigo-500 text-white",
        icon: <Activity size={16} className="text-indigo-500" />,
      },
      {
        key: "slow",
        name: "Slow Moving (0.1% - 20%)",
        description: "Requires attention, stock accumulating.",
        items: slow,
        colorClass: "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300",
        badgeClass: "bg-amber-500 text-slate-800",
        icon: <AlertTriangle size={16} className="text-amber-500" />,
      },
      {
        key: "inactive",
        name: "Inactive / No Stock (0%)",
        description: "Zero sales or out of stock items.",
        items: inactive,
        colorClass: "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300",
        badgeClass: "bg-rose-500 text-white",
        icon: <XCircle size={16} className="text-rose-500" />,
      },
    ];
  }, [data]);

  // Detect scroll to bottom
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    const isBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 30;
    if (isBottom && onLoadMore && !isLoadingMore && data.length < (totalLoaded ?? data.length)) {
      onLoadMore();
    }
  };

  if (data.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-slate-50/50 dark:bg-slate-900/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-8 min-h-[300px]">
        <Package size={32} className="text-slate-400 dark:text-slate-500 mb-2 animate-pulse" />
        <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">No summary records matching filters</span>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col space-y-3 overflow-hidden animate-fadeIn">
      {/* Information Header */}
      <div className="flex items-center justify-between shrink-0 bg-slate-50/60 dark:bg-slate-900/60 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
        <div className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">
          Performance Bands Mode
        </div>
        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold flex items-center gap-1.5">
          <span>Showing {data.length} of {totalLoaded ?? data.length} loaded items</span>
        </div>
      </div>

      {/* Bands Grid/Accordion container */}
      <div 
        onScroll={handleScroll}
        className="flex-grow min-h-0 overflow-y-auto pr-1 space-y-4"
      >
        {bands.map((band) => {
          const isExpanded = expandedBands[band.key];
          const hasItems = band.items.length > 0;

          // Calculate band totals
          const bandSalesValue = band.items.reduce((acc, it) => acc + Number(it.totalSaleValue || 0), 0);
          const bandSalesQty = band.items.reduce((acc, it) => acc + Number(it.totalSaleQty || 0), 0);

          return (
            <div 
              key={band.key}
              className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424] overflow-hidden transition-shadow duration-300 ${
                hasItems ? "shadow-3xs hover:shadow-xs" : "opacity-60"
              }`}
            >
              {/* Header bar */}
              <div 
                onClick={() => hasItems && toggleBand(band.key)}
                className={`p-3.5 flex flex-wrap items-center justify-between gap-3 select-none cursor-pointer transition-colors ${
                  isExpanded && hasItems ? "border-b border-slate-150 dark:border-slate-800" : ""
                } ${band.colorClass}`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {band.icon}
                  <div className="min-w-0">
                    <h3 className="text-xs font-black uppercase tracking-tight flex items-center gap-2">
                      <span>{band.name}</span>
                      <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black tracking-wider uppercase ${band.badgeClass}`}>
                        {band.items.length} {type === "branch-summary" ? "branches" : type === "category-summary" ? "categories" : "departments"}
                      </span>
                    </h3>
                    <p className="text-[9px] font-bold text-slate-500 dark:text-slate-400 mt-0.5 leading-none">
                      {band.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  {hasItems && (
                    <div className="hidden sm:flex items-center gap-4 text-[9.5px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1">
                        Sales: <span className="text-slate-800 dark:text-slate-200">{formatQty(bandSalesQty)} qty</span>
                      </span>
                      <span className="flex items-center gap-1">
                        Value: <span className="text-slate-800 dark:text-slate-200">{formatCurrency(bandSalesValue)}</span>
                      </span>
                    </div>
                  )}

                  {hasItems ? (
                    isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />
                  ) : null}
                </div>
              </div>

              {/* Rows List */}
              {isExpanded && hasItems && (
                <div className="p-3 space-y-2.5">
                  {band.items.map((item: any, idx: number) => {
                    const header = getCardHeader(item);
                    const opStock = Number(item.totalOpeningStock || 0);
                    const saleQty = Number(item.totalSaleQty || 0);
                    const str = item.str;

                    return (
                      <div 
                        key={idx}
                        onDoubleClick={() => {
                          if (header.canDrillDown && onCardDoubleClick) {
                            onCardDoubleClick(item);
                          }
                        }}
                        className={`p-4 rounded-xl border border-slate-150/70 dark:border-slate-800 bg-slate-50/20 dark:bg-slate-850/40 hover:bg-white dark:hover:bg-slate-800 hover:border-primary transition-all duration-300 flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative group overflow-hidden ${
                          header.canDrillDown ? "cursor-pointer" : ""
                        }`}
                      >
                        {/* Status Left Accent Indicator Line */}
                        <div className={`absolute left-0 top-0 bottom-0 w-1 transition-colors duration-300 ${
                          str >= 50 ? "bg-emerald-500 group-hover:bg-emerald-600" :
                          str >= 20 ? "bg-indigo-500 group-hover:bg-indigo-600" :
                          str > 0 ? "bg-amber-500 group-hover:bg-amber-600" : "bg-rose-500 group-hover:bg-rose-600"
                        }`} />

                        {/* Title and Badge details */}
                        <div className="flex-1 min-w-0 pl-3">
                          <div className="flex items-center gap-2">
                            <h4 className="text-[12.5px] font-black text-slate-800 dark:text-white group-hover:text-primary transition-colors uppercase tracking-tight truncate">
                              {header.title}
                            </h4>
                            {header.canDrillDown && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (onCardDoubleClick) onCardDoubleClick(item);
                                }}
                                className="h-5 w-5 rounded bg-slate-100 dark:bg-slate-800 text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-primary/10 hover:text-primary hover:border-primary/30 transition-all flex items-center justify-center cursor-pointer border border-transparent"
                                title="Click to drill down"
                              >
                                <ArrowUpRight size={11} />
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                            <span>{header.subtitle}</span>
                            {header.badge && (
                              <>
                                <span className="h-1 w-1 rounded bg-slate-200 dark:bg-slate-700" />
                                <span className="flex items-center gap-0.5 font-bold">
                                  <MapPin size={9} />
                                  <span>{header.badge}</span>
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* STR Visualization Gauge */}
                        <div className="w-full lg:w-56 shrink-0 flex flex-col space-y-1">
                          <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-wider">
                            <span className="text-slate-400 dark:text-slate-500">Sell-Through Rate</span>
                            <span className={
                              str >= 50 ? "text-emerald-600 dark:text-emerald-400 font-extrabold" :
                              str >= 20 ? "text-indigo-600 dark:text-indigo-400 font-extrabold" :
                              str > 0 ? "text-amber-600 dark:text-amber-400 font-extrabold" : "text-rose-500 dark:text-rose-400 font-extrabold"
                            }>
                              {str.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div 
                              style={{ width: `${str}%` }}
                              className={`h-full rounded-full transition-all duration-500 ${
                                str >= 50 ? "bg-gradient-to-r from-emerald-400 to-teal-500" :
                                str >= 20 ? "bg-gradient-to-r from-indigo-400 to-blue-500" :
                                str > 0 ? "bg-gradient-to-r from-amber-400 to-orange-500" : "bg-rose-500"
                              }`}
                            />
                          </div>
                        </div>

                        {/* Numeric Stats - Widened to 480px, no truncation, wrap-safe */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 lg:w-[480px] shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-150/60 dark:border-slate-800 text-left">
                          <div>
                            <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-0.5">Op. Stock</span>
                            <span className="text-xs font-black text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">{formatQty(opStock)}</span>
                          </div>
                          <div>
                            <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-0.5">Sales Qty</span>
                            <span className="text-xs font-black text-slate-750 dark:text-slate-200 tabular-nums whitespace-nowrap">{formatQty(saleQty)}</span>
                          </div>
                          <div>
                            <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-0.5">Stock Value</span>
                            <span className="text-xs font-black text-indigo-700 dark:text-indigo-300 tabular-nums whitespace-nowrap">
                              {formatCurrency(Number(item.totalOpeningStockValue || 0))}
                            </span>
                          </div>
                          <div>
                            <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-0.5">Sales Value</span>
                            <span className="text-xs font-black text-emerald-700 dark:text-emerald-300 tabular-nums whitespace-nowrap">
                              {formatCurrency(Number(item.totalSaleValue || 0))}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {/* Loading More Indicator */}
        {isLoadingMore && (
          <div className="py-4 flex justify-center items-center gap-2 text-slate-400 dark:text-slate-500 text-xs font-bold shrink-0">
            <Loader2 size={16} className="animate-spin text-primary" />
            <span className="uppercase tracking-wider">Loading more summary items...</span>
          </div>
        )}
      </div>
    </div>
  );
}
