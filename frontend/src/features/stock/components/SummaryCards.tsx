import { Package, MapPin, CircleDollarSign, ShoppingCart, TrendingUp, ArrowUpRight, Loader2 } from "lucide-react";

interface Props {
  data: any[];
  totalLoaded?: number;
  type: "branch-summary" | "department-summary" | "category-summary" | "monthly-sale-report";
  onLoadMore?: () => void;
  isLoadingMore?: boolean;
  onCardDoubleClick?: (item: any) => void;
}

export default function SummaryCards({ data, totalLoaded, type, onLoadMore, isLoadingMore = false, onCardDoubleClick }: Props) {
  // Helper to format values
  const formatCurrency = (val: number) => {
    return `₹${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatQty = (val: number) => {
    return val.toLocaleString();
  };

  // Helper to resolve name and metadata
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

  // Detect scroll to bottom
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    // Check if scrolled within 30px of bottom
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
          Card View Mode
        </div>
        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold flex items-center gap-1.5">
          <span>Showing {data.length} of {totalLoaded ?? data.length} loaded cards</span>
          {type === "branch-summary" && (
            <span className="text-primary font-extrabold text-[9px] uppercase tracking-wide">
              (Double-click/tap arrow to drill down)
            </span>
          )}
        </div>
      </div>

      {/* Grid container */}
      <div 
        onScroll={handleScroll}
        className="flex-grow min-h-0 overflow-y-auto pr-1"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-2">
          {data.map((item, index) => {
            const header = getCardHeader(item);
            
            // Calculate Sell-Through Rate (STR) - Industry standard metric
            const opStock = Number(item.totalOpeningStock ?? item.Opening ?? item.opening ?? 0);
            const saleQty = Number(item.totalSaleQty ?? item.SaleQty ?? item.sale_qty ?? 0);
            const str = opStock > 0 ? Math.min((saleQty / opStock) * 100, 100) : 0;

            // Resolve color accent based on performance
            const accentColor = 
              opStock === 0 && saleQty === 0 ? "bg-rose-500" :
              str >= 50 ? "bg-emerald-500" :
              str >= 20 ? "bg-indigo-500" :
              str > 0 ? "bg-amber-500" : "bg-rose-500";

            return (
              <div
                key={index}
                onDoubleClick={() => {
                  if (header.canDrillDown && onCardDoubleClick) {
                    onCardDoubleClick(item);
                  }
                }}
                className={`group bg-white dark:bg-[#0d1424] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-3xs hover:shadow-md hover:border-primary transition-all duration-300 flex flex-col justify-between relative overflow-hidden ${
                  header.canDrillDown ? "cursor-pointer select-none" : ""
                }`}
              >
                {/* Visual performance accent top bar */}
                <div className={`absolute top-0 left-0 h-1.5 w-full ${accentColor} opacity-70 group-hover:opacity-100 transition-opacity duration-300`} />

                {/* Card Header */}
                <div className="space-y-1 mb-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[13px] font-black text-slate-800 dark:text-white group-hover:text-primary transition-colors uppercase tracking-tight line-clamp-1">
                      {header.title}
                    </h3>
                    {header.canDrillDown && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onCardDoubleClick) onCardDoubleClick(item);
                        }}
                        className="h-6 w-6 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-150 dark:border-slate-700 flex items-center justify-center text-slate-400 group-hover:bg-primary/10 group-hover:text-primary group-hover:border-primary/30 transition-all cursor-pointer"
                        title="Double-click card or click here to view branch details"
                      >
                        <ArrowUpRight size={13} />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    <span>{header.subtitle}</span>
                    {header.badge && (
                      <>
                        <span className="h-1 w-1 rounded-full bg-slate-200 dark:bg-slate-700" />
                        <span className="text-slate-550 dark:text-slate-400 flex items-center gap-0.5 font-bold">
                          <MapPin size={9} className="text-slate-400 dark:text-slate-500" />
                          <span>{header.badge}</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Metrics Grid */}
                <div className="grid grid-cols-2 gap-3.5 pt-3.5 border-t border-slate-100/80 dark:border-slate-800">
                  {/* Opening Stock */}
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-lg bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center text-blue-500 dark:text-blue-400 shrink-0">
                      <Package size={14} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider block leading-none mb-0.5">
                        Op. Stock
                      </span>
                      <span className="text-xs font-black text-slate-700 dark:text-slate-200 block tabular-nums leading-snug whitespace-nowrap">
                        {formatQty(opStock)}
                      </span>
                    </div>
                  </div>

                  {/* Sale Qty */}
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-lg bg-orange-50 dark:bg-orange-950/40 flex items-center justify-center text-orange-500 dark:text-orange-400 shrink-0">
                      <ShoppingCart size={14} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider block leading-none mb-0.5">
                        Sale Qty
                      </span>
                      <span className="text-xs font-black text-orange-700 dark:text-orange-400 block tabular-nums leading-snug whitespace-nowrap">
                        {formatQty(saleQty)}
                      </span>
                    </div>
                  </div>

                  {/* Stock Value */}
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center text-indigo-500 dark:text-indigo-400 shrink-0">
                      <CircleDollarSign size={14} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider block leading-none mb-0.5">
                        Stock Value
                      </span>
                      <span className="text-[11px] font-black text-indigo-800 dark:text-indigo-300 block tabular-nums leading-snug whitespace-nowrap" title={formatCurrency(Number(item.totalOpeningStockValue || 0))}>
                        {formatCurrency(Number(item.totalOpeningStockValue || 0))}
                      </span>
                    </div>
                  </div>

                  {/* Sale Value */}
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-500 dark:text-emerald-400 shrink-0">
                      <TrendingUp size={14} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider block leading-none mb-0.5">
                        Sale Value
                      </span>
                      <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-300 block tabular-nums leading-snug whitespace-nowrap" title={formatCurrency(Number(item.totalSaleValue || 0))}>
                        {formatCurrency(Number(item.totalSaleValue || 0))}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sell-Through Rate KPI Indicator */}
                <div className="mt-4 pt-2.5 border-t border-slate-50 dark:border-slate-800 flex flex-col space-y-1">
                  <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-wider">
                    <span className="text-slate-400 dark:text-slate-500">Sell-Through Rate</span>
                    <span className={str > 60 ? "text-emerald-600 dark:text-emerald-400 font-extrabold" : str > 30 ? "text-amber-600 dark:text-amber-400 font-extrabold" : "text-indigo-600 dark:text-indigo-400 font-extrabold"}>
                      {str.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${str}%` }}
                      className={`h-full rounded-full transition-all duration-500 ${
                        str > 60
                          ? "bg-gradient-to-r from-emerald-400 to-teal-600"
                          : str > 30
                          ? "bg-gradient-to-r from-amber-400 to-orange-500"
                          : "bg-gradient-to-r from-indigo-400 to-blue-500"
                      }`}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Loading More Indicator */}
        {isLoadingMore && (
          <div className="py-4 flex justify-center items-center gap-2 text-slate-400 dark:text-slate-500 text-xs font-bold shrink-0">
            <Loader2 size={16} className="animate-spin text-primary" />
            <span className="uppercase tracking-wider">Loading more summary cards...</span>
          </div>
        )}
      </div>
    </div>
  );
}
