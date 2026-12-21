import {
  LayoutDashboard,
  GitBranch,
  FileSpreadsheet,
  Target,
  Settings,
  Percent,
  BarChart3,
  Layers,
  Boxes,
  TrendingUp,
  CalendarDays,
  Code2,
  Building2,
  Truck,
  ArrowRightLeft,
  PackageCheck,
  Receipt,
  Sparkles,
  ShoppingCart,
  SlidersHorizontal,
  RefreshCw,
  Tag,
  Users,
} from "lucide-react";

import type { SidebarSectionType } from "../types/sidebar.types";

export const sidebarSections: SidebarSectionType[] = [
  {
    id: 1,
    section: "Overview",
    items: [
      {
        id: 11,
        title: "Executive Dashboard",
        icon: LayoutDashboard,
        path: "/dashboard",
      },
    ],
  },
  {
    id: 2,
    section: "Inventory Reports",
    items: [
      {
        id: 22,
        title: "Branch Master",
        icon: GitBranch,
        path: "/stock/branch-master",
      },
      {
        id: 51,
        title: "Oracle Item Master",
        tooltip: "Oracle Item Master Format synced from Market99 API",
        icon: Boxes,
        path: "/stock/oracle-item-master",
      },
      {
        id: 23,
        title: "Scheme Report",
        tooltip: "Active Promotional Schemes & Offers Report (reg_offer)",
        icon: Tag,
        path: "/stock/scheme-report",
      },
      {
        id: 46,
        title: "Monthly DCSI Ason",
        tooltip: "Monthly Department, Category, Subcategory & Imp/Local Stock & Sale Report",
        icon: BarChart3,
        path: "/stock/monthly-dcsi-ason",
      },
      {
        id: 27,
        title: "Daily Stock & Sale",
        tooltip: "Day Wise Opening Stock and Sale Report Store Wise",
        icon: CalendarDays,
        path: "/stock/day-wise-stock-sale",
      },
      {
        id: 50,
        title: "Item-Wise Daily Stock & Sale",
        tooltip: "Item-Wise Daily Opening Stock, Sale Value & Discount",
        icon: CalendarDays,
        path: "/stock/day-wise-opening-stock-sale",
      },
      {
        id: 28,
        title: "Item Margin Comparison",
        tooltip: "Item Wise Monthly Margin Report Comparison",
        icon: Percent,
        path: "/stock/margin-comparison",
      },
      {
        id: 29,
        title: "Import/Local Sale & Stock",
        tooltip: "Import & Local Sub-Category Wise MTD Sale & Stock Report",
        icon: Layers,
        path: "/stock/import-local-sale-stock",
      },
      {
        id: 32,
        title: "Daily Import-Local Cont%",
        tooltip: "Daily Import vs Local Sale Contribution % Report",
        icon: Percent,
        path: "/stock/daily-import-local-sale-cont",
      },
      {
        id: 33,
        title: "Holding Inv & Pending PO",
        tooltip: "Sub-Category wise holding inventry & Pending PO report",
        icon: Boxes,
        path: "/stock/holding-inventory-pending-po",
      },
      {
        id: 36,
        title: "Branch Wise Stock",
        tooltip: "Branch Wise Consolidated Stock Report",
        icon: Building2,
        path: "/stock/branch-wise-consolidated",
      },
      {
        id: 45,
        title: "Closing Stock",
        tooltip: "Monthly Closing Stock Drill-Down Reports",
        icon: Boxes,
        path: "/stock/branch-closing-stock",
        subItems: [
          {
            title: "Branch Wise",
            path: "/stock/branch-closing-stock",
            tooltip: "Branch Wise Monthly Closing Stock (Drill-Down to Item Wise)",
          },
          {
            title: "Department Wise",
            path: "/stock/department-closing-stock",
            tooltip: "Department Wise Monthly Closing Stock (Drill-Down to Item Wise)",
          },
          {
            title: "Subcategory Wise",
            path: "/stock/subcategory-closing-stock",
            tooltip: "Subcategory Wise Monthly Closing Stock (Drill-Down to Item Wise)",
          },
          {
            title: "Scheme Wise",
            path: "/stock/scheme-closing-stock",
            tooltip: "Scheme Wise Monthly Closing Stock (Drill-Down to Item Wise)",
          },
        ],
      },
      {
        id: 37,
        title: "PO Tracking",
        tooltip: "Purchase Order Tracking and GRN Delivery Report",
        icon: Truck,
        path: "/stock/po-tracking",
      },
      {
        id: 38,
        title: "WH Pending STO (Item)",
        tooltip: "WH TO STORES PENDING STO - Item Wise",
        icon: ArrowRightLeft,
        path: "/stock/wh-to-stores-pending-sto-item-wise",
      },
      {
        id: 39,
        title: "Last GRN",
        tooltip: "Last GRN Purchase Date, Bill Date & Net Amount Report",
        icon: PackageCheck,
        path: "/stock/last-grn",
      },
      {
        id: 40,
        title: "Purchase GRN Summary",
        tooltip: "Purchase (GRN) Summary Report with Taxes & Net Amount",
        icon: Receipt,
        path: "/stock/purchase-grn-summary",
      },
      {
        id: 41,
        title: "New Launch Performance",
        tooltip: "New Launch Item Performance Report, Sell-Through % & Stock",
        icon: Sparkles,
        path: "/stock/new-launch-item-performance",
      },
      {
        id: 44,
        title: "Supplier Performance",
        tooltip: "Supplier Performance Report: SKU Catalog Status & Sales Velocity",
        icon: Building2,
        path: "/stock/supplier-performance",
      },
      {
        id: 42,
        title: "OTB Format Local",
        tooltip: "Open To Buy (OTB) Local Planning & Procurement Report",
        icon: ShoppingCart,
        path: "/stock/otb-format-local",
      },
      {
        id: 43,
        title: "Price Range",
        tooltip: "Price Range Analysis: Item Details, Subcategory & Department Summaries",
        icon: SlidersHorizontal,
        path: "/price-range/item-details",
        subItems: [
          {
            title: "Item Details",
            tooltip: "Item details with pricing, cost, sales, stock & price range",
            path: "/price-range/item-details",
          },
          {
            title: "Subcategory Price Summary",
            tooltip: "Subcategory wise price range summary and sourcing distribution",
            path: "/price-range/subcategory-summary",
          },
          {
            title: "Department Summary",
            tooltip: "Department summary of SKU count, sales and stock value",
            path: "/price-range/department-summary",
          },
        ],
      },
      {
        id: 30,
        title: "Margin Reports",
        tooltip: "Department wise Margin Growth & Daily Margin Reports",
        icon: BarChart3,
        path: "/margin/daily-margin",
        subItems: [
          {
            title: "Daily Margin Report",
            tooltip: "Daily Local vs Import Sales Margin % Report",
            path: "/margin/daily-margin",
          },
          {
            title: "Monthly Vendor Margin",
            tooltip: "Monthly Vendor Wise & Margin Comparision Report",
            path: "/margin/monthly-vendor-margin",
          },
          {
            title: "Dept Monthly Growth",
            tooltip: "Department wise Margin Growth-Degrowth Monthly",
            path: "/margin/dept-monthly-growth",
          },
          {
            title: "Dept Yearly Growth",
            tooltip: "Department wise Margin Growth-Degrowth Yearly",
            path: "/margin/dept-yearly-growth",
          },
        ],
      },
      {
        id: 26,
        title: "Target vs Achievement",
        icon: Target,
        path: "/target-achievement/store-targets",
        subItems: [
          {
            title: "Store Targets",
            path: "/target-achievement/store-targets",
          },
          {
            title: "Department Targets",
            path: "/target-achievement/department",
          },
          {
            title: "Subcategory Wise",
            tooltip: "Target vs. Achievement of Local Department (Sub Category Wise)",
            path: "/target-achievement/subcategory",
          },
          {
            title: "Day Wise Store Sale",
            path: "/target-achievement/day-wise-store-sale",
          },
        ],
      },
      {
        id: 34,
        title: "Vendor & SubCat Sales",
        tooltip: "Local- All Vendor & Sub Category Wise Sale Value",
        icon: TrendingUp,
        path: "/sales/local-imp-dept-wise",
        subItems: [
          {
            title: "Local - Imp Dept Wise",
            tooltip:
              "Same Month Last Year vs Current Year Month Department wise Sale Comparison",
            path: "/sales/local-imp-dept-wise",
          },
          {
            title: "Local - Imp Sub-Cat Wise",
            tooltip:
              "Same Month Last Year vs Current Year Month Sale Comparison (Sub-Category Wise)",
            path: "/sales/local-imp-subcat-wise",
          },
          {
            title: "Local - Imp Vendor Wise",
            tooltip:
              "Vendor Wise Same Month Last Year vs Current Year Month Sale Comparison",
            path: "/sales/local-imp-vendor-wise",
          },
        ],
      },
    ],
  },
  {
    id: 3,
    section: "Operations",
    items: [
      {
        id: 31,
        title: "Ingestion Engine",
        icon: FileSpreadsheet,
        path: "/stock/ingestion",
      },
      {
        id: 42,
        title: "Data Sync & Summary",
        tooltip: "Backend Data Counts, Date Availability & Manual Sync",
        icon: RefreshCw,
        path: "/data-sync",
      },
      {
        id: 35,
        title: "API Catalog",
        tooltip: "Complete API Catalog, Parameters, Payloads & Response Examples",
        icon: Code2,
        path: "/api-docs",
      },
    ],
  },
  {
    id: 4,
    section: "Preferences",
    items: [
      {
        id: 43,
        title: "User & Role Access",
        tooltip: "Manage portal users, roles & branch assignments",
        icon: Users,
        path: "/admin/users",
      },
      {
        id: 41,
        title: "Settings",
        icon: Settings,
        path: "/settings",
      },
    ],
  },
];
