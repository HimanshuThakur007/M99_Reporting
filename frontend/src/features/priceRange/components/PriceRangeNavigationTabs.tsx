import React from "react";
import { Link } from "react-router-dom";
import { ListFilter, Layers, Building2, SlidersHorizontal } from "lucide-react";
import { ROUTES } from "../../../app/routes/routePaths";

interface Props {
  activeTab: "item-details" | "subcategory-summary" | "department-summary";
  counts?: {
    itemDetails?: number;
    subcategory?: number;
    department?: number;
  };
}

export const PriceRangeNavigationTabs: React.FC<Props> = ({
  activeTab,
  counts,
}) => {
  const tabs = [
    {
      id: "item-details",
      title: "Item Details",
      path: ROUTES.PRICE_RANGE_ITEM_DETAILS || "/price-range/item-details",
      icon: ListFilter,
      count: counts?.itemDetails,
      description: "SKU level pricing, cost, sale & stock details",
    },
    {
      id: "subcategory-summary",
      title: "Subcategory Price Summary",
      path:
        ROUTES.PRICE_RANGE_SUBCAT_SUMMARY || "/price-range/subcategory-summary",
      icon: Layers,
      count: counts?.subcategory,
      description: "Subcategory aggregated by price range & sourcing",
    },
    {
      id: "department-summary",
      title: "Department Summary",
      path:
        ROUTES.PRICE_RANGE_DEPT_SUMMARY || "/price-range/department-summary",
      icon: Building2,
      count: counts?.department,
      description: "Department wide totals & inventory distribution",
    },
  ];

  return (
    <div className="bg-white dark:bg-[#0b1329] border-b border-slate-200 dark:border-slate-800 px-4 pt-3 pb-0 shrink-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-[#3BA4BA]/15 text-[#3BA4BA] dark:bg-[#3BA4BA]/25 flex items-center justify-center font-bold">
            <SlidersHorizontal size={17} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
                Price Range Reports
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-[#3BA4BA]/15 text-[#2A7C8D] dark:text-[#55c7de] uppercase tracking-wider">
                Retail Intelligence
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Interactive price band breakdown, SKU distribution & stock valuation
            </p>
          </div>
        </div>
      </div>

      {/* Tabs list */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-transparent -mb-[1px]">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <Link
              key={tab.id}
              to={tab.path}
              className={`group flex items-center gap-2 px-3.5 py-2.5 rounded-t-xl text-xs font-bold border-b-2 transition-all shrink-0 ${
                isActive
                  ? "border-[#3BA4BA] text-[#2A7C8D] dark:text-[#4ec4db] bg-slate-50/80 dark:bg-slate-800/40"
                  : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100/60 dark:hover:bg-slate-800/30"
              }`}
            >
              <Icon
                size={14}
                className={`transition-colors ${
                  isActive
                    ? "text-[#3BA4BA]"
                    : "text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300"
                }`}
              />
              <span>{tab.title}</span>
              {tab.count !== undefined && (
                <span
                  className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono transition-colors ${
                    isActive
                      ? "bg-[#3BA4BA]/20 text-[#246b7a] dark:text-[#67d4ea]"
                      : "bg-slate-200/70 dark:bg-slate-800 text-slate-500 group-hover:text-slate-700"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
};

export default PriceRangeNavigationTabs;
