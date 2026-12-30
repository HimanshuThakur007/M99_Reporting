import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
// import ChatbotWidget from "../components/Chatbot/ChatbotWidget";
import { FilterProvider } from "../context/FilterContext";
import { DesktopProvider, useDesktop, MOD_KEY } from "../context/DesktopContext";
import { useTheme } from "../context/ThemeContext";
import { Database } from "lucide-react";
import ProgressBar from "../components/ui/ProgressBar";
import Sidebar from "../features/sidebarMenu/components/Sidebar";
import DesktopMenuBar from "../components/desktop/DesktopMenuBar";
import SpotlightSearch from "../components/desktop/SpotlightSearch";
import KeyboardShortcutsModal from "../components/desktop/KeyboardShortcutsModal";

const DashboardLayoutContent = () => {
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { settings, isDark, setThemeMode } = useTheme();
  const { activeApp, setShortcutsHelpOpen } = useDesktop();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onToggleSidebar = () => setIsCollapsed((prev) => !prev);
    const onToggleTheme = () => setThemeMode(isDark ? "light" : "dark");
    window.addEventListener("erp-toggle-sidebar", onToggleSidebar);
    window.addEventListener("erp-toggle-theme", onToggleTheme);
    return () => {
      window.removeEventListener("erp-toggle-sidebar", onToggleSidebar);
      window.removeEventListener("erp-toggle-theme", onToggleTheme);
    };
  }, [isDark, setThemeMode]);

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
      path === "/masters/branch-master" ||
      path === "/stock/branch-master" ||
      (path === "/stock" && currentTab === "branch-master")
    )
      return "Branch Master";
    if (
      path === "/schemes/campaign-report" ||
      path === "/stock/scheme-report" ||
      (path === "/stock" && currentTab === "scheme-report")
    )
      return "SCHEME CAMPAIGN REPORT ITEM WISE";
    if (
      path === "/sales/monthly-sale" ||
      path === "/stock/monthly-sale" ||
      (path === "/stock" && currentTab === "monthly-sale")
    )
      return "MONTHLY SALE REPORT";
    if (path === "/sales/agg-sale-month" || path === "/reports/agg-sale-month")
      return "MONTHLY SALE REPORT WITH QTY & VALUE";
    if (
      path === "/stock-sales/day-wise-stock-sale" ||
      path === "/stock/day-wise-stock-sale" ||
      (path === "/stock" && currentTab === "day-wise-stock-sale")
    )
      return "DAY-WISE STOCK AND SALE REPORT STORE WISE";
    if (
      path === "/stock-sales/day-wise-opening-stock-sale" ||
      path === "/stock/day-wise-opening-stock-sale"
    )
      return "ITEM-WISE DAILY OPENING STOCK, SALE & DISCOUNT";
    if (
      path === "/sales/daily-import-local-sale-cont" ||
      path === "/stock/daily-import-local-sale-cont" ||
      (path === "/stock" && currentTab === "daily-import-local-sale-cont")
    )
      return "DAILY IMPORT - LOCAL SALE CONT%";
    if (path === "/stock/holding-inventory-pending-po")
      return "SUB CAT WISE HOLDING INVENTORY & PENDING PO REPORT";
    if (
      path === "/stock/branch-wise-consolidated" ||
      (path === "/stock" && currentTab === "branch-wise-consolidated")
    )
      return "BRANCH WISE CONSOLIDATED STOCK REPORT";
    if (path === "/stock/branch-closing-stock")
      return "Branch Wise Monthly Closing Stock";
    if (path === "/stock/department-closing-stock")
      return "Department Wise Monthly Closing Stock";
    if (path === "/stock/subcategory-closing-stock")
      return "Subcategory Wise Monthly Closing Stock";
    if (path === "/stock/scheme-closing-stock")
      return "Scheme Wise Monthly Closing Stock";
    if (path === "/stock-sales/monthly-dcsi-ason" || path === "/stock/monthly-dcsi-ason")
      return "Monthly DCSI Ason";
    if (
      path === "/purchase/po-tracking" ||
      path === "/stock/po-tracking" ||
      (path === "/stock" && currentTab === "po-tracking")
    )
      return "PO TRACKING REPORT";
    if (
      path === "/stock/wh-to-stores-pending-sto-item-wise" ||
      (path === "/stock" && currentTab === "wh-to-stores-pending-sto-item-wise")
    )
      return "PENDING GIT - WH TO STORES PENDING STO - ITEM WISE";
    if (
      path === "/purchase/last-grn" ||
      path === "/stock/last-grn" ||
      (path === "/stock" && currentTab === "last-grn")
    )
      return "LAST GRN DATE";
    if (
      path === "/purchase/grn-summary" ||
      path === "/stock/purchase-grn-summary" ||
      (path === "/stock" && currentTab === "purchase-grn-summary")
    )
      return "PURCHASE (GRN) (SUMMARY) FROM DATE RANGE";
    if (
      path === "/sales/new-launch-item-performance" ||
      path === "/stock/new-launch-item-performance" ||
      (path === "/stock" && currentTab === "new-launch-item-performance")
    )
      return "NEW LAUNCH ITEM REPORT SALE PERFORMENCE";
    if (
      path === "/suppliers/performance" ||
      path === "/stock/supplier-performance" ||
      path === "/supplier-performance" ||
      (path === "/stock" && currentTab === "supplier-performance")
    )
      return "Supplier Performance Report";
    if (
      path === "/purchase/otb-format-local" ||
      path === "/purchase/otp-format-local" ||
      path === "/stock/otb-format-local" ||
      path === "/stock/otp-format-local" ||
      (path === "/stock" &&
        (currentTab === "otb-format-local" ||
          currentTab === "otp-format-local"))
    )
      return "OTB FORMAT LOCAL";
    if (
      path === "/margin/item-comparison" ||
      path === "/stock/margin-comparison" ||
      (path === "/stock" && currentTab === "margin-comparison")
    )
      return "ITEM WISE MONTHLY MARGIN REPORT COMPARISION";
    if (
      path === "/stock-sales/import-local-sale-stock" ||
      path === "/stock/import-local-sale-stock" ||
      (path === "/stock" && currentTab === "import-local-sale-stock")
    )
      return "LOCAL IMPORT- MTD SALE & CLOSING STK";
    if (path === "/margin/daily-margin") return "DAILY MARGIN REPORT";
    if (path === "/margin/monthly-vendor-margin")
      return "VENDOR WISE MARGIN REPORT";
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
    if (path === "/admin/users") return "User & Role Access Control";
    if (path === "/sales/local-imp-dept-wise")
      return "SALE COMPARISON Y TO Y (MONTH TO MONTH) (BRANCH WISE & DEPARTMENT WISE)";
    if (path === "/sales/local-imp-subcat-wise")
      return "Same Month Last Year vs Current Year Month Sale Comparison";
    if (path === "/sales/local-imp-vendor-wise")
      return "Vendor Wise Same Month Last Year vs Current Year Month Sale Comparison";
    if (
      path === "/operations/ingestion" ||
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
      return "LOCAL-IMPORT SUB-CATEGORY WISE TARGET VS. ACHIEVEMENT";
    if (
      path === "/target-achievement/day-wise-store-sale" ||
      (path === "/target-achievement" && currentTab === "day-wise-store-sale")
    )
      return "Day-Wise Store Sale Performance";
    if (path === "/masters/oracle-item-master" || path === "/stock/oracle-item-master")
      return "Oracle Item Master";
    if (path === "/sales/branch-day-date-sale" || path === "/stock/branch-day-date-sale")
      return "BRANCH WISE DAY & DATE WISE SALE REPORT";
    if (path === "/sales/branch-monthly-sale" || path === "/stock/branch-monthly-sale")
      return "Branch Wise Monthly Sale Report";
    if (path === "/sales/vendor-subcat-sale")
      return "LOCAL - ALL VENDOR & SUB CATEGORY WISE SALE VALUE";
    if (path === "/profile") return "My Profile & Security";
    if (path === "/settings") return "System & Typography Settings";
    if (path === "/data-sync") return "Backend Data Sync & Summary";
    if (path === "/api-docs") return "API Catalog & Developer Hub";
    if (path.startsWith("/target-achievement"))
      return "Target vs Achievement Report";
    return "Analytics Portal";
  };

  const formattedDateTime = `${now.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })} ${now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;

  return (
    <div className="relative flex flex-col h-screen w-full overflow-hidden bg-[#f8fafc] dark:bg-[#070a13] font-sans">
      {/* Top ERP Menu Bar & Quick Action Toolbar */}
      <DesktopMenuBar
        title={getBreadcrumbName()}
        isSidebarCollapsed={isCollapsed}
        onToggleSidebar={() => setIsCollapsed((prev) => !prev)}
        onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        isDashboard={false}
        activeFiltersCount={0}
        onOpenFilters={() => {}}
        onClearFilters={() => {}}
      />

      {/* Main Full-Bleed ERP Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Navigation Explorer */}
        <Sidebar
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
          isCollapsed={isCollapsed}
        />

        {/* Right Report Area */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-white dark:bg-[#070a13]">
          {/* Main Report Content Pane */}
          <main
            className={`flex-1 ${isDashboard ? "p-0 overflow-y-auto flex flex-col" : "p-0 overflow-hidden flex flex-col"}`}
          >
            <Outlet />
          </main>
        </div>
      </div>

      {/* Bottom Desktop ERP Status Bar */}
      <footer className="h-6 shrink-0 flex items-center justify-between px-3 bg-slate-100 dark:bg-[#0b1120] border-t border-slate-300/80 dark:border-slate-800 text-[10px] text-slate-600 dark:text-slate-400 select-none">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-bold">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <Database size={10} />
            <span>MSSQL Live</span>
          </span>
          <span className="text-slate-300 dark:text-slate-700">|</span>
          <span className="hidden sm:inline truncate font-medium">
            {activeApp?.section || "Workspace"} › {getBreadcrumbName()}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden md:inline">Zoom: {settings.fontScale}%</span>
          <span className="hidden md:inline text-slate-300 dark:text-slate-700">|</span>
          <span className="hidden sm:inline font-mono text-[9.5px]">
            {MOD_KEY}+K Quick Jump
          </span>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
          <button
            type="button"
            onClick={() => setShortcutsHelpOpen(true)}
            className="hidden sm:inline font-mono text-[9.5px] hover:text-[#0d6b8b] dark:hover:text-sky-400 cursor-pointer transition-colors"
            title={`View all keyboard shortcuts (${MOD_KEY}+? or ?)`}
          >
            {MOD_KEY}+? Shortcuts
          </button>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
          <span className="font-semibold">{formattedDateTime}</span>
        </div>
      </footer>

      {/* Quick Jump & Keyboard Shortcuts Modals */}
      <SpotlightSearch />
      <KeyboardShortcutsModal />
      {/* <ChatbotWidget /> */}
    </div>
  );
};

const DashboardLayout = () => {
  return (
    <DesktopProvider>
      <FilterProvider>
        <ProgressBar />
        <DashboardLayoutContent />
      </FilterProvider>
    </DesktopProvider>
  );
};

export default DashboardLayout;
