import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import FilterDrawer from "./FilterDrawer";
// import ChatbotWidget from "../components/Chatbot/ChatbotWidget";
import { FilterProvider, useFilter } from "../context/FilterContext";
import { X, FilterX } from "lucide-react";
import ProgressBar from "../components/ui/ProgressBar";
import Sidebar from "../features/sidebarMenu/components/Sidebar";
import Header from "../components/Header";

const ActiveFiltersBar = () => {
  const {
    selectedBranches,
    setSelectedBranches,
    selectedCategories,
    setSelectedCategories,
    selectedSubCategories,
    setSelectedSubCategories,
    selectedDepartments,
    setSelectedDepartments,
    selectedVendors,
    setSelectedVendors,
    selectedStatus,
    setSelectedStatus,
    selectedSourcing,
    setSelectedSourcing,
    itemSearch,
    setItemSearch,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    handleClearFilters,
    activeFiltersCount,
  } = useFilter();

  if (activeFiltersCount === 0) return null;

  return (
    <div className="flex shrink-0 items-center justify-between px-3 py-1 bg-white/70 dark:bg-[#070a13]/70 backdrop-blur-lg border-b border-slate-200/60 dark:border-slate-800/60 shadow-[0_1px_2px_rgba(0,0,0,0.01)] gap-2 flex-wrap animate-fadeIn relative z-20">
      <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
        <span className="text-[9px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest mr-1 whitespace-nowrap">
          Active Filters:
        </span>

        {/* Branch Pills */}
        {selectedBranches.map((b) => (
          <span
            key={`branch-${b.value}`}
            className="inline-flex items-center gap-1.5 bg-blue-500/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/20 dark:border-blue-500/30 px-2.5 py-0.5 rounded-lg text-[10px] font-bold shadow-2xs hover:bg-blue-500/15 transition-all"
          >
            <span>Branch: {b.label}</span>
            <button
              onClick={() =>
                setSelectedBranches(
                  selectedBranches.filter((item) => item.value !== b.value),
                )
              }
              className="text-blue-500 hover:text-blue-900 dark:hover:text-blue-100 cursor-pointer"
            >
              <X size={10} className="stroke-[2.5]" />
            </button>
          </span>
        ))}

        {/* Category Pills */}
        {selectedCategories.map((c) => (
          <span
            key={`cat-${c.value}`}
            className="inline-flex items-center gap-1.5 bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 dark:border-indigo-500/30 px-2.5 py-0.5 rounded-lg text-[10px] font-bold shadow-2xs hover:bg-indigo-500/15 transition-all"
          >
            <span>Cat: {c.label}</span>
            <button
              onClick={() =>
                setSelectedCategories(
                  selectedCategories.filter((item) => item.value !== c.value),
                )
              }
              className="text-indigo-500 hover:text-indigo-900 dark:hover:text-indigo-100 cursor-pointer"
            >
              <X size={10} className="stroke-[2.5]" />
            </button>
          </span>
        ))}

        {/* Subcategory Pills */}
        {selectedSubCategories.map((s) => (
          <span
            key={`sub-${s.value}`}
            className="inline-flex items-center gap-1.5 bg-purple-500/10 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/20 dark:border-purple-500/30 px-2.5 py-0.5 rounded-lg text-[10px] font-bold shadow-2xs hover:bg-purple-500/15 transition-all"
          >
            <span>Subcat: {s.label}</span>
            <button
              onClick={() =>
                setSelectedSubCategories(
                  selectedSubCategories.filter(
                    (item) => item.value !== s.value,
                  ),
                )
              }
              className="text-purple-500 hover:text-purple-900 dark:hover:text-purple-100 cursor-pointer"
            >
              <X size={10} className="stroke-[2.5]" />
            </button>
          </span>
        ))}

        {/* Department Pills */}
        {selectedDepartments.map((d) => (
          <span
            key={`dept-${d.value}`}
            className="inline-flex items-center gap-1.5 bg-violet-500/10 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 border border-violet-500/20 dark:border-violet-500/30 px-2.5 py-0.5 rounded-lg text-[10px] font-bold shadow-2xs hover:bg-violet-500/15 transition-all"
          >
            <span>Dept: {d.label}</span>
            <button
              onClick={() =>
                setSelectedDepartments(
                  selectedDepartments.filter((item) => item.value !== d.value),
                )
              }
              className="text-violet-500 hover:text-violet-900 dark:hover:text-violet-100 cursor-pointer"
            >
              <X size={10} className="stroke-[2.5]" />
            </button>
          </span>
        ))}

        {/* Vendor Pills */}
        {selectedVendors.map((v) => (
          <span
            key={`vendor-${v.value}`}
            className="inline-flex items-center gap-1.5 bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 dark:border-emerald-500/30 px-2.5 py-0.5 rounded-lg text-[10px] font-bold shadow-2xs hover:bg-emerald-500/15 transition-all"
          >
            <span>Vendor: {v.label}</span>
            <button
              onClick={() =>
                setSelectedVendors(
                  selectedVendors.filter((item) => item.value !== v.value),
                )
              }
              className="text-emerald-500 hover:text-emerald-900 dark:hover:text-emerald-100 cursor-pointer"
            >
              <X size={10} className="stroke-[2.5]" />
            </button>
          </span>
        ))}

        {/* Status Pills */}
        {selectedStatus.map((st) => (
          <span
            key={`status-${st.value}`}
            className="inline-flex items-center gap-1.5 bg-cyan-500/10 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20 dark:border-cyan-500/30 px-2.5 py-0.5 rounded-lg text-[10px] font-bold shadow-2xs hover:bg-cyan-500/15 transition-all"
          >
            <span>Status: {st.label}</span>
            <button
              onClick={() =>
                setSelectedStatus(
                  selectedStatus.filter((item) => item.value !== st.value),
                )
              }
              className="text-cyan-500 hover:text-cyan-900 dark:hover:text-cyan-100 cursor-pointer"
            >
              <X size={10} className="stroke-[2.5]" />
            </button>
          </span>
        ))}

        {/* Sourcing Pills */}
        {selectedSourcing.map((src) => (
          <span
            key={`sourcing-${src.value}`}
            className="inline-flex items-center gap-1.5 bg-teal-500/10 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 border border-teal-500/20 dark:border-teal-500/30 px-2.5 py-0.5 rounded-lg text-[10px] font-bold shadow-2xs hover:bg-teal-500/15 transition-all"
          >
            <span>Sourcing: {src.label}</span>
            <button
              onClick={() =>
                setSelectedSourcing(
                  selectedSourcing.filter((item) => item.value !== src.value),
                )
              }
              className="text-teal-500 hover:text-teal-900 dark:hover:text-teal-100 cursor-pointer"
            >
              <X size={10} className="stroke-[2.5]" />
            </button>
          </span>
        ))}

        {/* Keyword Search Pill */}
        {itemSearch.trim() && (
          <span className="inline-flex items-center gap-1.5 bg-slate-500/10 dark:bg-slate-500/20 text-slate-700 dark:text-slate-300 border border-slate-500/20 dark:border-slate-500/30 px-2.5 py-0.5 rounded-lg text-[10px] font-bold shadow-2xs hover:bg-slate-500/15 transition-all">
            <span>Search: {itemSearch.trim()}</span>
            <button
              onClick={() => setItemSearch("")}
              className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              <X size={10} className="stroke-[2.5]" />
            </button>
          </span>
        )}

        {/* Start Date Pill */}
        {startDate && (
          <span className="inline-flex items-center gap-1.5 bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/20 dark:border-amber-500/30 px-2.5 py-0.5 rounded-lg text-[10px] font-bold shadow-2xs hover:bg-amber-500/15 transition-all">
            <span>From: {startDate}</span>
            <button
              onClick={() => setStartDate("")}
              className="text-amber-500 hover:text-amber-900 dark:hover:text-amber-100 cursor-pointer"
            >
              <X size={10} className="stroke-[2.5]" />
            </button>
          </span>
        )}

        {/* End Date Pill */}
        {endDate && (
          <span className="inline-flex items-center gap-1.5 bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/20 dark:border-amber-500/30 px-2.5 py-0.5 rounded-lg text-[10px] font-bold shadow-2xs hover:bg-amber-500/15 transition-all">
            <span>To: {endDate}</span>
            <button
              onClick={() => setEndDate("")}
              className="text-amber-500 hover:text-amber-900 dark:hover:text-amber-100 cursor-pointer"
            >
              <X size={10} className="stroke-[2.5]" />
            </button>
          </span>
        )}
      </div>

      {/* Clear All Button */}
      <button
        onClick={handleClearFilters}
        className="flex items-center gap-1 h-6 px-2.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 hover:border-rose-300 text-rose-600 dark:text-rose-400 text-[10px] font-black cursor-pointer transition-colors shadow-3xs uppercase tracking-wider bg-white dark:bg-slate-900"
      >
        <FilterX size={11} />
        <span>Clear All</span>
      </button>
    </div>
  );
};

const DashboardLayoutContent = () => {
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { setIsDrawerOpen, activeFiltersCount, handleClearFilters } =
    useFilter();

  const isDashboard = location.pathname === "/dashboard";
  const path = location.pathname;
  const searchParams = new URLSearchParams(location.search);
  const currentTab = searchParams.get("tab") || "ledger";

  const getBreadcrumbName = () => {
    if (isDashboard) return "Executive Analytics Dashboard";
    if (
      path === "/stock/ledger" ||
      (path === "/stock" && currentTab === "ledger")
    )
      return "Stock Ledger Report";
    if (
      path === "/stock/branch-master" ||
      (path === "/stock" && currentTab === "branch-master")
    )
      return "Branch Master";
    if (
      path === "/stock/scheme-report" ||
      (path === "/stock" && currentTab === "scheme-report")
    )
      return "Scheme Report";
    if (
      path === "/stock/monthly-sale" ||
      (path === "/stock" && currentTab === "monthly-sale")
    )
      return "Monthly Sale & Stock Report";
    if (
      path === "/stock/day-wise-stock-sale" ||
      (path === "/stock" && currentTab === "day-wise-stock-sale")
    )
      return "Day Wise Opening Stock and Sale Report Store Wise";
    if (
      path === "/stock/daily-import-local-sale-cont" ||
      (path === "/stock" && currentTab === "daily-import-local-sale-cont")
    )
      return "Daily Import-Local Sale Cont%";
    if (path === "/stock/holding-inventory-pending-po")
      return "Sub-Category wise holding inventry & Pending PO report";
    if (
      path === "/stock/branch-wise-consolidated" ||
      (path === "/stock" && currentTab === "branch-wise-consolidated")
    )
      return "Branch Wise Consolidated Stock";
    if (path === "/stock/branch-closing-stock")
      return "Branch Wise Monthly Closing Stock";
    if (path === "/stock/department-closing-stock")
      return "Department Wise Monthly Closing Stock";
    if (path === "/stock/subcategory-closing-stock")
      return "Subcategory Wise Monthly Closing Stock";
    if (path === "/stock/scheme-closing-stock")
      return "Scheme Wise Monthly Closing Stock";
    if (path === "/stock/monthly-dcsi-ason") return "Monthly DCSI Ason";
    if (
      path === "/stock/po-tracking" ||
      (path === "/stock" && currentTab === "po-tracking")
    )
      return "PO Tracking Report";
    if (
      path === "/stock/wh-to-stores-pending-sto-item-wise" ||
      (path === "/stock" && currentTab === "wh-to-stores-pending-sto-item-wise")
    )
      return "WH TO STORES PENDING STO - Item Wise";
    if (
      path === "/stock/last-grn" ||
      (path === "/stock" && currentTab === "last-grn")
    )
      return "Last GRN Report";
    if (
      path === "/stock/purchase-grn-summary" ||
      (path === "/stock" && currentTab === "purchase-grn-summary")
    )
      return "Purchase (GRN) Summary Report";
    if (
      path === "/stock/new-launch-item-performance" ||
      (path === "/stock" && currentTab === "new-launch-item-performance")
    )
      return "New Launch Item Performance Report";
    if (
      path === "/stock/supplier-performance" ||
      path === "/supplier-performance" ||
      (path === "/stock" && currentTab === "supplier-performance")
    )
      return "Supplier Performance Report";
    if (
      path === "/stock/otb-format-local" ||
      path === "/stock/otp-format-local" ||
      (path === "/stock" &&
        (currentTab === "otb-format-local" ||
          currentTab === "otp-format-local"))
    )
      return "OTB Format Local Report";
    if (
      path === "/stock/margin-comparison" ||
      (path === "/stock" && currentTab === "margin-comparison")
    )
      return "Item Wise Monthly Margin Report Comparison";
    if (
      path === "/stock/import-local-sale-stock" ||
      (path === "/stock" && currentTab === "import-local-sale-stock")
    )
      return "Import & Local Sub-Category Wise MTD Sale & Stock Report";
    if (path === "/margin/daily-margin") return "Daily Margin Report";
    if (path === "/margin/monthly-vendor-margin")
      return "Monthly Vendor Wise & Margin Comparision Report";
    if (path === "/margin/dept-monthly-growth")
      return "Department wise Margin Growth-Degrowth Monthly";
    if (path === "/margin/dept-yearly-growth")
      return "Department wise Margin Growth-Degrowth Yearly";
    if (path === "/price-range/item-details")
      return "Price Range - Item Details";
    if (path === "/price-range/subcategory-summary")
      return "Price Range - Subcategory Price Summary";
    if (path === "/price-range/department-summary")
      return "Price Range - Department Summary";
    if (path === "/price-range") return "Price Range Analysis";
    if (path === "/sales/local-imp-dept-wise")
      return "Same Month Last Year vs Current Year Month Department wise Sale Comparison";
    if (path === "/sales/local-imp-subcat-wise")
      return "Same Month Last Year vs Current Year Month Sale Comparison";
    if (path === "/sales/local-imp-vendor-wise")
      return "Vendor Wise Same Month Last Year vs Current Year Month Sale Comparison";
    if (
      path === "/stock/ingestion" ||
      (path === "/stock" && currentTab === "ingestion")
    )
      return "Operations / Ingestion Engine";
    if (
      path === "/target-achievement/store-targets" ||
      (path === "/target-achievement" && currentTab === "store-targets")
    )
      return "Store Targets Management & Upload";
    if (
      path === "/target-achievement/department" ||
      (path === "/target-achievement" && currentTab === "department")
    )
      return "Department Target vs Actual Report";
    if (path === "/target-achievement/subcategory")
      return "Target vs. Achievement of Local Department (Sub Category Wise)";
    if (
      path === "/target-achievement/day-wise-store-sale" ||
      (path === "/target-achievement" && currentTab === "day-wise-store-sale")
    )
      return "Day-Wise Store Sale Performance";
    if (path === "/settings") return "System & Typography Settings";
    if (path === "/data-sync") return "Backend Data Sync & Summary";
    if (path === "/api-docs") return "API Catalog & Developer Hub";
    if (path.startsWith("/target-achievement"))
      return "Target vs Achievement Report";
    return "Analytics Portal";
  };

  return (
    <div className="relative flex h-screen w-full overflow-hidden bg-[#f8fafc] dark:bg-[#070a13] font-sans transition-colors duration-200">
      {/* Background Gradient Blobs */}
      <div className="absolute top-[-10%] left-[-5%] w-[45%] h-[45%] bg-primary/6 rounded-full blur-[100px] pointer-events-none z-0" />
      <div className="absolute bottom-[-10%] right-[-5%] w-[45%] h-[45%] bg-[#feed00]/2.5 rounded-full blur-[100px] pointer-events-none z-0" />

      {/* Sidebar Component (Handles both desktop & mobile) */}
      <Sidebar
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed(!isCollapsed)}
      />

      {/* Main Right Container */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative z-10">
        {/* Sticky top bar header */}
        <Header
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          title={getBreadcrumbName()}
          activeFiltersCount={activeFiltersCount}
          onOpenFilters={() => setIsDrawerOpen(true)}
          onClearFilters={handleClearFilters}
          hideFiltersButton={!isDashboard}
        />

        {/* Dynamic active filters pills list (only on Dashboard) */}
        {isDashboard && <ActiveFiltersBar />}

        {/* Main Content Pane */}
        <main
          className={`flex-1 ${isDashboard ? "p-3 lg:p-4 overflow-y-auto" : "p-1.5 overflow-hidden flex flex-col"}`}
        >
          <Outlet />
        </main>
      </div>

      {/* Global filters drawer and AI widget */}
      {isDashboard && <FilterDrawer />}
      {/* <ChatbotWidget /> */}
    </div>
  );
};

const DashboardLayout = () => {
  return (
    <FilterProvider>
      <ProgressBar />
      <DashboardLayoutContent />
    </FilterProvider>
  );
};

export default DashboardLayout;
