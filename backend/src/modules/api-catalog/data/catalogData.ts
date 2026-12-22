export interface QueryParamDef {
  name: string;
  type: string;
  required: boolean;
  defaultValue?: string;
  description: string;
  example?: string;
}

export interface PayloadFieldDef {
  field: string;
  type: string;
  required: boolean;
  defaultValue?: string;
  description: string;
  example?: any;
}

export interface DataSourceTableDef {
  database: string;
  table: string;
  role: string;
  columns?: string;
}

export interface DataSourceInfo {
  summary: string;
  tables: DataSourceTableDef[];
  joins?: string[];
  calculations?: string[];
  filtersAndRules?: string[];
  notes?: string;
}

export interface ApiCatalogEntry {
  id?: number;
  module: string;
  name: string;
  method: "GET" | "POST" | "DELETE" | "PUT" | "PATCH";
  endpoint: string;
  description: string;
  queryParams?: QueryParamDef[];
  requestPayload?: PayloadFieldDef[];
  exampleRequest: {
    curl?: string;
    url?: string;
    body?: any;
  };
  exampleResponse: any;
  headers?: Record<string, string>;
  dataSource?: DataSourceInfo;
}

export const ALL_APP_APIS: ApiCatalogEntry[] = [
  // ── 1. AUTHENTICATION MODULE ────────────────────────────────────────────────
  {
    module: "Authentication",
    name: "User Login",
    method: "POST",
    endpoint: "/api/auth/login",
    description: "Authenticates an existing user using email address and password. Returns a secure JWT bearer token and user profile details.",
    requestPayload: [
      { field: "email", type: "string", required: true, description: "Valid email address of the registered user", example: "admin@example.com" },
      { field: "password", type: "string", required: true, description: "User password (minimum 6 characters)", example: "admin123" }
    ],
    headers: { "Content-Type": "application/json" },
    exampleRequest: {
      curl: "curl -X POST http://localhost:5000/api/auth/login -H \"Content-Type: application/json\" -d '{\"email\":\"admin@example.com\",\"password\":\"admin123\"}'",
      body: { email: "admin@example.com", password: "admin123" }
    },
    exampleResponse: {
      success: true,
      message: "Login successful",
      token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOjEsImVtYWlsIjoiYWRtaW5AZXhhbXBsZS5jb20iLCJpYXQiOjE3MD...",
      user: {
        id: 1,
        name: "Administrator",
        email: "admin@example.com"
      }
    }
  },
  {
    module: "Authentication",
    name: "User Registration",
    method: "POST",
    endpoint: "/api/auth/register",
    description: "Registers a new user account with hashed password and email verification validation.",
    requestPayload: [
      { field: "name", type: "string", required: true, description: "Full name of the user (min 3 characters)", example: "John Doe" },
      { field: "email", type: "string", required: true, description: "Unique email address for authentication", example: "john@example.com" },
      { field: "password", type: "string", required: true, description: "Secure password (min 6 characters)", example: "secretPass123" }
    ],
    headers: { "Content-Type": "application/json" },
    exampleRequest: {
      curl: "curl -X POST http://localhost:5000/api/auth/register -H \"Content-Type: application/json\" -d '{\"name\":\"John Doe\",\"email\":\"john@example.com\",\"password\":\"secretPass123\"}'",
      body: { name: "John Doe", email: "john@example.com", password: "secretPass123" }
    },
    exampleResponse: {
      success: true,
      message: "User registered successfully",
      user: {
        id: 2,
        name: "John Doe",
        email: "john@example.com",
        createdAt: "2026-11-12T10:00:00.000Z"
      }
    }
  },

  // ── 2. DAY WISE STOCK & SALE STORE WISE ─────────────────────────────────────
  {
    module: "Day Wise Stock & Sale",
    name: "Day Wise Opening Stock & Sale Report Store Wise",
    method: "GET",
    endpoint: "/api/reports/day-wise-stock-sale",
    description: "Fetches live daily stock and net sale quantity data joined across agg_sale_day, items, and branch_master with pagination (e.g. 500 rows/scroll), total sale qty, and closing stock (empty/null).",
    queryParams: [
      { name: "branches", type: "string | number | array", required: false, description: "Filter by one or multiple branch codes (e.g. 5095, 5087)", example: "5095,5087" },
      { name: "departments", type: "string | array", required: false, description: "Filter by department names (e.g. MEN, WOMEN, KIDS)", example: "MEN,WOMEN" },
      { name: "categories", type: "string | array", required: false, description: "Filter by category names", example: "APPAREL" },
      { name: "subcategories", type: "string | array", required: false, description: "Filter by sub-categories", example: "SHIRTS" },
      { name: "vendors", type: "string | array", required: false, description: "Filter by supplier / vendor names", example: "ZARA,LEVIS" },
      { name: "monthYear", type: "string", required: false, defaultValue: "2026-11", description: "Target year-month (YYYY-MM)", example: "2026-11" },
      { name: "startDate", type: "string", required: false, description: "Start date (YYYY-MM-DD)", example: "2026-11-01" },
      { name: "endDate", type: "string", required: false, description: "End date (YYYY-MM-DD)", example: "2026-11-30" },
      { name: "search", type: "string", required: false, description: "Search query across SKU, product name, store name, or company", example: "COTTON SHIRT" },
      { name: "page", type: "number", required: false, defaultValue: "1", description: "Page number for infinite scroll pagination", example: "1" },
      { name: "limit", type: "number", required: false, defaultValue: "500", description: "Number of rows per page/chunk", example: "500" }
    ],
    exampleRequest: {
      url: "/api/reports/day-wise-stock-sale?monthYear=2026-11&page=1&limit=500",
      curl: "curl -X GET \"http://localhost:5000/api/reports/day-wise-stock-sale?monthYear=2026-11&page=1&limit=500\""
    },
    exampleResponse: {
      success: true,
      data: {
        days: [
          { dateStr: "01/11/2026", isoDate: "2026-11-01", dayName: "SUN", dayNum: 1, isWeekend: true },
          { dateStr: "02/11/2026", isoDate: "2026-11-02", dayName: "MON", dayNum: 2, isWeekend: false }
        ],
        rows: [
          {
            id: "5095_SKU1001_1",
            sno: 1,
            storeName: "AJMER - MITTAL MALL",
            companyName: "ADIDAS INDIA",
            department: "FOOTWEAR",
            category: "SPORTS",
            subCategory: "RUNNING SHOES",
            newCompanyName: "ADIDAS INDIA PVT LTD",
            sku: "SKU1001",
            productName: "ADIDAS RUNFALCON 3.0",
            totalSaleQty: 24,
            closingStock: null,
            purchaseRate: 1540.0,
            saleRate: 2599.0,
            "c_01/11/2026": null,
            "s_01/11/2026": 5,
            "c_02/11/2026": null,
            "s_02/11/2026": 3
          }
        ],
        summaryMetrics: {
          totalRecords: 245000,
          totalStores: 113,
          totalSKUs: 85000,
          totalDays: 30,
          totalSaleQty: 345020,
          totalClosingStock: 0,
          currentPage: 1,
          totalPages: 490,
          hasMore: true,
          limit: 500
        }
      }
    }
  },
  {
    module: "Day Wise Stock & Sale",
    name: "Day Wise Stock & Sale All Branches Summary",
    method: "GET",
    endpoint: "/api/reports/day-wise-stock-sale/stores-summary",
    description: "High-performance aggregate query that groups sales across all 113 branches in ~50ms for AG Grid Tree View Level 0 rendering, showing store totals and day-by-day sales.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, defaultValue: "2026-11", description: "Target year-month (YYYY-MM)", example: "2026-11" },
      { name: "branches", type: "string | array", required: false, description: "Filter specific branch codes", example: "5095,5087" },
      { name: "departments", type: "string | array", required: false, description: "Filter by department", example: "MEN" }
    ],
    exampleRequest: {
      url: "/api/reports/day-wise-stock-sale/stores-summary?monthYear=2026-11",
      curl: "curl -X GET \"http://localhost:5000/api/reports/day-wise-stock-sale/stores-summary?monthYear=2026-11\""
    },
    exampleResponse: {
      success: true,
      data: {
        stores: [
          {
            sno: 1,
            storeCode: 5095,
            storeName: "AJMER - MITTAL MALL",
            totalItems: 1840,
            totalSaleQty: 4520,
            closingStock: null,
            "s_01/11/2026": 210,
            "s_02/11/2026": 185
          },
          {
            sno: 2,
            storeCode: 5087,
            storeName: "AMRAVATI - TAPADIA CITY CENTRE",
            totalItems: 1620,
            totalSaleQty: 3910,
            closingStock: null,
            "s_01/11/2026": 175,
            "s_02/11/2026": 160
          }
        ],
        summaryMetrics: {
          totalStores: 113,
          totalItems: 245000,
          totalSaleQty: 345020
        }
      }
    }
  },
  {
    module: "Day Wise Stock & Sale",
    name: "Export Day Wise Stock & Sale to Excel (Streamed)",
    method: "GET",
    endpoint: "/api/reports/day-wise-stock-sale/export-excel",
    description: "Streams formatted Excel (.xlsx) file using ExcelJS WorkbookWriter without truncating at 15,000 rows, exporting the complete 200,000+ records dataset cleanly.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, defaultValue: "2026-11", description: "Target year-month (YYYY-MM)", example: "2026-11" },
      { name: "branches", type: "string | array", required: false, description: "Filter branches", example: "5095" },
      { name: "search", type: "string", required: false, description: "Search keyword", example: "SHIRT" }
    ],
    exampleRequest: {
      url: "/api/reports/day-wise-stock-sale/export-excel?monthYear=2026-11",
      curl: "curl -O -J \"http://localhost:5000/api/reports/day-wise-stock-sale/export-excel?monthYear=2026-11\""
    },
    exampleResponse: {
      status: "Binary XLSX Stream",
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      contentDisposition: "attachment; filename=\"Day_Wise_Opening_Stock_and_Sale_Report_Store_Wise_2026-11.xlsx\""
    }
  },

  // ── 3. ITEM MARGIN COMPARISON ──────────────────────────────────────────────
  {
    module: "Item Margin Comparison",
    name: "Item Wise Monthly Margin Report Comparison",
    method: "GET",
    endpoint: "/api/reports/item-margin-comparison",
    description: "Fetches live comparison of item sales, purchase rate, sale rate, margin value, and margin % between two months or periods from items and agg_sale_month tables.",
    queryParams: [
      { name: "search", type: "string", required: false, description: "Search SKU, description, item name, or vendor", example: "T-SHIRT" },
      { name: "department", type: "string", required: false, description: "Filter by department", example: "MEN" },
      { name: "category", type: "string", required: false, description: "Filter by category", example: "CASUAL" },
      { name: "status", type: "string", required: false, description: "Active or Inactive status filter", example: "ACTIVE" },
      { name: "impLocal", type: "string", required: false, description: "IMPORT or LOCAL sourcing filter", example: "IMPORT" },
      { name: "vendorName", type: "string", required: false, description: "Filter by vendor name", example: "RAYMOND" },
      { name: "finYear", type: "number", required: false, defaultValue: "2026", description: "Financial year", example: "2026" },
      { name: "page", type: "number", required: false, defaultValue: "1", description: "Page number", example: "1" },
      { name: "limit", type: "number", required: false, defaultValue: "100", description: "Items per page", example: "100" }
    ],
    exampleRequest: {
      url: "/api/reports/item-margin-comparison?page=1&limit=50&finYear=2026",
      curl: "curl -X GET \"http://localhost:5000/api/reports/item-margin-comparison?page=1&limit=50&finYear=2026\""
    },
    exampleResponse: {
      success: true,
      data: [
        {
          sno: 1,
          sku: "SKU9982",
          productName: "SLIM FIT LINEN SHIRT",
          department: "MEN",
          category: "SHIRTS",
          subCategory: "CASUAL SHIRTS",
          vendorName: "RAYMOND LTD",
          impLocal: "LOCAL",
          status: "ACTIVE",
          purchaseRate: 850.0,
          saleRate: 1499.0,
          currentMonthQty: 180,
          currentMonthSale: 269820,
          currentMonthMarginVal: 116820,
          currentMonthMarginPct: 43.3,
          prevMonthQty: 140,
          prevMonthSale: 209860,
          prevMonthMarginVal: 90860,
          prevMonthMarginPct: 43.3,
          growthPct: 28.57
        }
      ],
      pagination: {
        page: 1,
        limit: 50,
        totalRecords: 14200,
        totalPages: 284
      }
    }
  },
  {
    module: "Item Margin Comparison",
    name: "Item Margin Comparison Filter Options",
    method: "GET",
    endpoint: "/api/reports/item-margin-comparison/filters",
    description: "Returns distinct list of departments, categories, statuses, and vendors available for filtering Item Margin Comparison.",
    queryParams: [],
    exampleRequest: {
      url: "/api/reports/item-margin-comparison/filters",
      curl: "curl -X GET \"http://localhost:5000/api/reports/item-margin-comparison/filters\""
    },
    exampleResponse: {
      success: true,
      filters: {
        departments: ["MEN", "WOMEN", "KIDS", "FOOTWEAR", "ACCESSORIES"],
        categories: ["APPAREL", "SHOES", "BAGS", "PERFUMES"],
        statuses: ["ACTIVE", "INACTIVE"],
        impLocal: ["IMPORT", "LOCAL"],
        vendors: ["RAYMOND LTD", "ADIDAS INDIA", "PUMA SPORTS", "LEVIS STRAUSS"]
      }
    }
  },
  {
    module: "Item Margin Comparison",
    name: "Export Item Margin Comparison Excel",
    method: "GET",
    endpoint: "/api/reports/item-margin-comparison/export-excel",
    description: "Generates styled Excel file containing item margin comparison data with calculation formulas.",
    queryParams: [
      { name: "department", type: "string", required: false, description: "Filter by department", example: "MEN" },
      { name: "finYear", type: "number", required: false, description: "Financial year", example: "2026" }
    ],
    exampleRequest: {
      url: "/api/reports/item-margin-comparison/export-excel?finYear=2026",
      curl: "curl -O -J \"http://localhost:5000/api/reports/item-margin-comparison/export-excel?finYear=2026\""
    },
    exampleResponse: {
      status: "Binary XLSX File",
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    }
  },

  // ── 4. DAILY MARGIN & IMPORT/LOCAL CONTRIBUTION ────────────────────────────
  {
    module: "Daily Margin & Cont%",
    name: "Daily Margin Report",
    method: "GET",
    endpoint: "/api/reports/daily-margin",
    description: "Daily Margin Report calculating daily sales, COGS, margin value, and margin % split between Local and Import items.",
    queryParams: [
      { name: "branches", type: "string | array", required: false, description: "Filter branch codes", example: "5095,5087" },
      { name: "departments", type: "string | array", required: false, description: "Filter departments", example: "MEN" },
      { name: "startDate", type: "string", required: false, description: "Start date (YYYY-MM-DD)", example: "2026-11-01" },
      { name: "endDate", type: "string", required: false, description: "End date (YYYY-MM-DD)", example: "2026-11-30" },
      { name: "months", type: "string | array", required: false, description: "Filter months (YYYY-MM)", example: "2026-11" }
    ],
    exampleRequest: {
      url: "/api/reports/daily-margin?months=2026-11",
      curl: "curl -X GET \"http://localhost:5000/api/reports/daily-margin?months=2026-11\""
    },
    exampleResponse: {
      success: true,
      data: {
        summary: {
          totalGrossSale: 12500000,
          totalNetSale: 11800000,
          totalCogs: 7200000,
          totalMarginValue: 4600000,
          overallMarginPct: 38.98
        },
        rows: [
          {
            dateStr: "01/11/2026",
            localSaleQty: 1200,
            localSaleVal: 480000,
            localMarginPct: 41.2,
            importSaleQty: 450,
            importSaleVal: 240000,
            importMarginPct: 35.8,
            totalSaleVal: 720000,
            totalMarginPct: 39.4
          }
        ]
      }
    }
  },
  {
    module: "Daily Margin & Cont%",
    name: "Daily Import-Local Sale Cont% Report",
    method: "GET",
    endpoint: "/api/reports/daily-import-local-sale-cont",
    description: "Calculates the daily contribution percentage of Import vs Local sales using ROUND((Import Sale / Total Sale) * 100, 2).",
    queryParams: [
      { name: "branches", type: "string | array", required: false, description: "Filter branches", example: "5095" },
      { name: "startDate", type: "string", required: false, description: "Start date", example: "2026-11-01" },
      { name: "endDate", type: "string", required: false, description: "End date", example: "2026-11-30" }
    ],
    exampleRequest: {
      url: "/api/reports/daily-import-local-sale-cont?startDate=2026-11-01&endDate=2026-11-30",
      curl: "curl -X GET \"http://localhost:5000/api/reports/daily-import-local-sale-cont?startDate=2026-11-01&endDate=2026-11-30\""
    },
    exampleResponse: {
      success: true,
      data: {
        summary: {
          totalLocalSale: 8450000,
          totalImportSale: 3350000,
          totalSale: 11800000,
          importContPct: 28.39,
          localContPct: 71.61
        },
        records: [
          {
            date: "2026-11-01",
            localSale: 280000,
            importSale: 120000,
            totalSale: 400000,
            importContPct: 30.0,
            localContPct: 70.0
          }
        ]
      }
    }
  },

  // ── 5. STORE TARGETS & ACHIEVEMENTS ─────────────────────────────────────────
  {
    module: "Store Targets & Achievements",
    name: "Get Store Targets List",
    method: "GET",
    endpoint: "/api/reports/store-targets",
    description: "Retrieves monthly targets set for all retail branches, including target amount, target days, and financial year.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Target month (e.g. OCT-2026 or 2026-10)", example: "OCT-2026" },
      { name: "search", type: "string", required: false, description: "Search store name or branch code", example: "PACIFIC" },
      { name: "finYear", type: "string", required: false, description: "Financial year", example: "2026" }
    ],
    exampleRequest: {
      url: "/api/reports/store-targets?monthYear=OCT-2026",
      curl: "curl -X GET \"http://localhost:5000/api/reports/store-targets?monthYear=OCT-2026\""
    },
    exampleResponse: {
      success: true,
      count: 13,
      targets: [
        {
          id: 1,
          branchCode: 5095,
          storeName: "AJMER - MITTAL MALL",
          region: "RAJSTHAN",
          monthYear: "OCT-2026",
          periodName: "1st OCT - 15th NOV",
          targetDays: 46,
          targetAmount: 3200000,
          createdAt: "2026-11-01T08:00:00.000Z"
        }
      ]
    }
  },
  {
    module: "Store Targets & Achievements",
    name: "Save Individual Store Target",
    method: "POST",
    endpoint: "/api/reports/store-targets",
    description: "Creates or updates an individual target amount and period for a store branch.",
    requestPayload: [
      { field: "branchCode", type: "number", required: true, description: "Unique branch code", example: 5095 },
      { field: "storeName", type: "string", required: true, description: "Name of the store branch", example: "AJMER - MITTAL MALL" },
      { field: "region", type: "string", required: false, description: "Region or state", example: "RAJSTHAN" },
      { field: "monthYear", type: "string", required: true, description: "Target month (e.g. OCT-2026)", example: "OCT-2026" },
      { field: "targetAmount", type: "number", required: true, description: "Target sales value in INR", example: 3200000 },
      { field: "targetDays", type: "number", required: false, description: "Number of target days", example: 46 }
    ],
    headers: { "Content-Type": "application/json" },
    exampleRequest: {
      curl: "curl -X POST http://localhost:5000/api/reports/store-targets -H \"Content-Type: application/json\" -d '{\"branchCode\":5095,\"storeName\":\"AJMER - MITTAL MALL\",\"targetAmount\":3200000,\"monthYear\":\"OCT-2026\"}'",
      body: { branchCode: 5095, storeName: "AJMER - MITTAL MALL", targetAmount: 3200000, monthYear: "OCT-2026", targetDays: 46 }
    },
    exampleResponse: {
      success: true,
      message: "Store target saved successfully",
      target: {
        id: 1,
        branchCode: 5095,
        storeName: "AJMER - MITTAL MALL",
        targetAmount: 3200000,
        monthYear: "OCT-2026"
      }
    }
  },
  {
    module: "Store Targets & Achievements",
    name: "Upload Store Targets Excel",
    method: "POST",
    endpoint: "/api/reports/upload-store-targets",
    description: "Uploads an Excel file containing bulk targets across all stores, automatically parsing SR. No., BRANCH CODE, STORES, REGION, and TARGET columns.",
    requestPayload: [
      { field: "file", type: "file (multipart/form-data)", required: true, description: "Excel spreadsheet (.xlsx) file with store targets", example: "Store_Targets.xlsx" },
      { field: "monthYear", type: "string", required: false, description: "Optional month override (e.g. OCT-2026)", example: "OCT-2026" },
      { field: "targetDays", type: "number", required: false, description: "Optional target days override", example: 46 }
    ],
    headers: { "Content-Type": "multipart/form-data" },
    exampleRequest: {
      curl: "curl -X POST http://localhost:5000/api/reports/upload-store-targets -F \"file=@/path/to/targets.xlsx\" -F \"monthYear=OCT-2026\""
    },
    exampleResponse: {
      success: true,
      message: "Successfully parsed and saved 113 store targets",
      insertedCount: 113,
      monthYear: "OCT-2026"
    }
  },
  {
    module: "Store Targets & Achievements",
    name: "Delete Store Target",
    method: "DELETE",
    endpoint: "/api/reports/store-targets/:id",
    description: "Deletes a specific store target record by its unique database ID.",
    queryParams: [],
    exampleRequest: {
      url: "/api/reports/store-targets/15",
      curl: "curl -X DELETE http://localhost:5000/api/reports/store-targets/15"
    },
    exampleResponse: {
      success: true,
      message: "Store target with ID 15 deleted successfully"
    }
  },
  {
    module: "Store Targets & Achievements",
    name: "Download Store Targets Excel Template",
    method: "GET",
    endpoint: "/api/reports/store-targets/template",
    description: "Generates and downloads a pre-formatted Excel template matching the official Store Target layout with styling, formulas, and headers.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, defaultValue: "OCT-2026", description: "Target month title in template", example: "OCT-2026" },
      { name: "targetDays", type: "number", required: false, description: "Number of days badge in header", example: "46" }
    ],
    exampleRequest: {
      url: "/api/reports/store-targets/template?monthYear=OCT-2026",
      curl: "curl -O -J \"http://localhost:5000/api/reports/store-targets/template?monthYear=OCT-2026\""
    },
    exampleResponse: {
      status: "Binary XLSX Template",
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    }
  },
  {
    module: "Store Targets & Achievements",
    name: "Sync Store Achievements from Logic ERP",
    method: "POST",
    endpoint: "/api/reports/store-achievements/sync",
    description: "Connects to external Logic ERP MSSQL database (SL_Txn, SL_Head, Comm_Calc_Info, Branch_Mst), computes live gross sales and returns, and caches achievements into the local DB.",
    requestPayload: [
      { field: "monthYear", type: "string", required: false, description: "Target month (e.g. 2026-11)", example: "2026-11" },
      { field: "startDate", type: "string", required: false, description: "Start date (YYYY-MM-DD)", example: "2026-11-01" },
      { field: "endDate", type: "string", required: false, description: "End date (YYYY-MM-DD)", example: "2026-11-30" },
      { field: "finYear", type: "string", required: false, description: "Financial year suffix (e.g. 2026)", example: "2026" }
    ],
    headers: { "Content-Type": "application/json" },
    exampleRequest: {
      curl: "curl -X POST http://localhost:5000/api/reports/store-achievements/sync -H \"Content-Type: application/json\" -d '{\"monthYear\":\"2026-11\"}'",
      body: { monthYear: "2026-11", startDate: "2026-11-01", endDate: "2026-11-30" }
    },
    exampleResponse: {
      success: true,
      message: "Synced and saved 113 store achievement records into local database",
      finYear: "2026",
      rowCount: 113,
      totalNetSale: 42500000
    }
  },
  {
    module: "Store Targets & Achievements",
    name: "Joined Store Target vs Achievement",
    method: "GET",
    endpoint: "/api/reports/store-target-vs-ach-data",
    description: "Combines target numbers with live sales achievements from Logic ERP / local DB to display achievement %, variance, and performance status.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Target month", example: "OCT-2026" },
      { name: "endDate", type: "string", required: false, description: "Cutoff date for achievement", example: "2026-11-15" }
    ],
    exampleRequest: {
      url: "/api/reports/store-target-vs-ach-data?monthYear=OCT-2026",
      curl: "curl -X GET \"http://localhost:5000/api/reports/store-target-vs-ach-data?monthYear=OCT-2026\""
    },
    exampleResponse: {
      success: true,
      data: [
        {
          branchCode: 5095,
          storeName: "AJMER - MITTAL MALL",
          region: "RAJSTHAN",
          targetAmount: 3200000,
          achievementAmount: 3450000,
          achievementPct: 107.81,
          varianceAmount: 250000,
          status: "EXCEEDED"
        }
      ]
    }
  },

  // ── 6. GENERAL REPORTS & ANALYTICS ──────────────────────────────────────────
  {
    module: "Reports & Analytics",
    name: "Branch Master Listing",
    method: "GET",
    endpoint: "/api/reports/branch-master",
    description: "Returns list of all registered retail stores and branches with state, GST info, phone number, address, and status.",
    queryParams: [
      { name: "search", type: "string", required: false, description: "Search store name, city, or branch code", example: "MALL" },
      { name: "state", type: "string", required: false, description: "Filter by state", example: "DELHI" },
      { name: "page", type: "number", required: false, defaultValue: "1", description: "Page number", example: "1" },
      { name: "limit", type: "number", required: false, defaultValue: "100", description: "Records per page", example: "100" }
    ],
    exampleRequest: {
      url: "/api/reports/branch-master?page=1&limit=50",
      curl: "curl -X GET \"http://localhost:5000/api/reports/branch-master?page=1&limit=50\""
    },
    exampleResponse: {
      success: true,
      data: [
        {
          id: 1,
          branchCode: 5095,
          branchName: "AJMER - MITTAL MALL",
          state: "RAJSTHAN",
          city: "AJMER",
          gstNumber: "08AAACR1234F1Z1",
          storeGrade: "A",
          userStatus: "ACTIVE"
        }
      ],
      total: 113
    }
  },
  {
    module: "Reports & Analytics",
    name: "Filter Dropdown Options",
    method: "GET",
    endpoint: "/api/reports/dropdown-options",
    description: "Dynamic filter options for the application filter drawer: branches, departments, categories, subcategories, vendors, and months.",
    queryParams: [
      { name: "department", type: "string", required: false, description: "Optional cascade filter by department", example: "MEN" },
      { name: "category", type: "string", required: false, description: "Optional cascade filter by category", example: "APPAREL" }
    ],
    exampleRequest: {
      url: "/api/reports/dropdown-options",
      curl: "curl -X GET \"http://localhost:5000/api/reports/dropdown-options\""
    },
    exampleResponse: {
      success: true,
      data: {
        branches: [{ value: 5095, label: "AJMER - MITTAL MALL" }],
        departments: [{ value: "MEN", label: "MEN" }],
        categories: [{ value: "APPAREL", label: "APPAREL" }],
        subcategories: [{ value: "SHIRTS", label: "SHIRTS" }],
        vendors: [{ value: "ADIDAS", label: "ADIDAS INDIA" }],
        months: [{ value: "2026-11", label: "November 2026" }]
      }
    }
  },
  {
    module: "Reports & Analytics",
    name: "Executive Dashboard Summary",
    method: "GET",
    endpoint: "/api/reports/dashboard-summary",
    description: "Aggregated high-level KPI metrics for the executive dashboard: total active branches, total SKUs, inventory value, and month-to-date sales.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Filter month (YYYY-MM)", example: "2026-11" }
    ],
    exampleRequest: {
      url: "/api/reports/dashboard-summary?monthYear=2026-11",
      curl: "curl -X GET \"http://localhost:5000/api/reports/dashboard-summary?monthYear=2026-11\""
    },
    exampleResponse: {
      success: true,
      data: {
        totalStores: 113,
        totalItems: 85200,
        totalStockQty: 1420500,
        totalStockValuation: 284100000,
        mtdSalesValue: 42500000,
        topStores: [
          { branchCode: 5017, branchName: "DEHRADUN - PACIFIC MALL", saleValue: 1220000 }
        ]
      }
    }
  },
  {
    module: "Reports & Analytics",
    name: "AI Inventory & Sales Chatbot",
    method: "POST",
    endpoint: "/api/reports/chatbot",
    description: "Natural language chatbot endpoint that answers operational questions about stock, sales, top-performing stores, and margin trends.",
    requestPayload: [
      { field: "message", type: "string", required: true, description: "Natural language question from the user", example: "Which store had highest sale in November?" }
    ],
    headers: { "Content-Type": "application/json" },
    exampleRequest: {
      curl: "curl -X POST http://localhost:5000/api/reports/chatbot -H \"Content-Type: application/json\" -d '{\"message\":\"Which store had highest sale in November?\"}'",
      body: { message: "Which store had highest sale in November?" }
    },
    exampleResponse: {
      success: true,
      reply: "In November 2026, DEHRADUN - PACIFIC MALL (Branch 5017) recorded the highest sales value with ₹1,220,000, achieving 112% of its target.",
      context: {
        topStore: "DEHRADUN - PACIFIC MALL",
        saleValue: 1220000
      }
    }
  },
  {
    module: "Reports & Analytics",
    name: "Column Visibility Preferences",
    method: "GET",
    endpoint: "/api/reports/column-visibility",
    description: "Retrieves user's saved AG Grid column visibility and layout preferences for a given report grid key.",
    queryParams: [
      { name: "key", type: "string", required: true, description: "Unique report grid identifier", example: "day-wise-stock-sale-grid" }
    ],
    exampleRequest: {
      url: "/api/reports/column-visibility?key=day-wise-stock-sale-grid",
      curl: "curl -X GET \"http://localhost:5000/api/reports/column-visibility?key=day-wise-stock-sale-grid\""
    },
    exampleResponse: {
      success: true,
      data: ["subCategory", "newCompanyName"]
    }
  },
  {
    module: "Reports & Analytics",
    name: "Save Column Visibility Preferences",
    method: "POST",
    endpoint: "/api/reports/column-visibility",
    description: "Saves user-customized hidden column list for a specific report table grid.",
    requestPayload: [
      { field: "key", type: "string", required: true, description: "Grid identifier key", example: "day-wise-stock-sale-grid" },
      { field: "hiddenColumns", type: "array of strings", required: true, description: "List of field names to hide", example: ["subCategory", "newCompanyName"] }
    ],
    headers: { "Content-Type": "application/json" },
    exampleRequest: {
      curl: "curl -X POST http://localhost:5000/api/reports/column-visibility -H \"Content-Type: application/json\" -d '{\"key\":\"day-wise-stock-sale-grid\",\"hiddenColumns\":[\"subCategory\"]}'",
      body: { key: "day-wise-stock-sale-grid", hiddenColumns: ["subCategory"] }
    },
    exampleResponse: {
      success: true,
      message: "Column visibility preferences saved successfully"
    }
  },

  // ── 7. MONTHLY SALES AGGREGATION (AGG_SALE_MONTH) ───────────────────────────
  {
    module: "Monthly Sales (AGG_SALE_MONTH)",
    name: "Get AGG Sale Month Data",
    method: "GET",
    endpoint: "/api/agg-sale-month",
    description: "Retrieves aggregated monthly sales, quantity, gross, discount, GST, and margin percentages grouped by store and item code.",
    queryParams: [
      { name: "finYear", type: "string", required: false, defaultValue: "2026", description: "Financial year", example: "2026" },
      { name: "finMonthNo", type: "string", required: false, description: "Financial month number (1-12)", example: "8" },
      { name: "storeCode", type: "string", required: false, description: "Store branch code", example: "5095" },
      { name: "itemCode", type: "string", required: false, description: "Item code", example: "SKU1001" },
      { name: "page", type: "string", required: false, defaultValue: "1", description: "Page number", example: "1" },
      { name: "limit", type: "string", required: false, defaultValue: "100", description: "Records per page", example: "100" }
    ],
    exampleRequest: {
      url: "/api/agg-sale-month?finYear=2026&finMonthNo=8&page=1&limit=50",
      curl: "curl -X GET \"http://localhost:5000/api/agg-sale-month?finYear=2026&finMonthNo=8&page=1&limit=50\""
    },
    exampleResponse: {
      success: true,
      data: [
        {
          id: 1,
          storeCode: 5095,
          itemCode: "SKU1001",
          finYear: 2026,
          finMonthNo: 8,
          saleQty: 48,
          grossSaleValue: 124752,
          discountValue: 12475,
          netSaleValue: 112277,
          marginValue: 48500,
          marginPct: 43.2
        }
      ],
      total: 84000
    }
  },
  {
    module: "Monthly Sales (AGG_SALE_MONTH)",
    name: "Sync AGG Sale Month from External DB",
    method: "POST",
    endpoint: "/api/agg-sale-month/sync",
    description: "Triggers background extraction and rollup of monthly sales transactions from Logic ERP SL_Txn tables into local agg_sale_month table.",
    requestPayload: [
      { field: "finYear", type: "string", required: false, description: "Target financial year", example: "2026" },
      { field: "months", type: "array", required: false, description: "List of month numbers (1-12) to sync", example: [7, 8] },
      { field: "branchCode", type: "number", required: false, description: "Optional single branch code", example: 5095 }
    ],
    headers: { "Content-Type": "application/json" },
    exampleRequest: {
      curl: "curl -X POST http://localhost:5000/api/agg-sale-month/sync -H \"Content-Type: application/json\" -d '{\"finYear\":\"2026\"}'",
      body: { finYear: "2026", months: [8] }
    },
    exampleResponse: {
      success: true,
      message: "Sync of AGG_SALE_MONTH completed successfully",
      syncedRows: 48500,
      durationMs: 3420
    }
  },
  {
    module: "Monthly Sales (AGG_SALE_MONTH)",
    name: "Get AGG Sale Month Sync Status",
    method: "GET",
    endpoint: "/api/agg-sale-month/status",
    description: "Checks record counts, table indexes, and latest updated timestamp for agg_sale_month.",
    queryParams: [],
    exampleRequest: {
      url: "/api/agg-sale-month/status",
      curl: "curl -X GET \"http://localhost:5000/api/agg-sale-month/status\""
    },
    exampleResponse: {
      success: true,
      status: {
        totalRecords: 184500,
        distinctStores: 113,
        distinctItems: 64200,
        lastUpdated: "2026-11-12T04:00:00.000Z"
      }
    }
  },

  // ── 8. DAILY SALES AGGREGATION (AGG_SALE_DAY) ───────────────────────────────
  {
    module: "Daily Sales (AGG_SALE_DAY)",
    name: "Get AGG Sale Day Data",
    method: "GET",
    endpoint: "/api/agg-sale-day",
    description: "Retrieves granular day-by-day sales data by date, store code, and SKU item code from the local agg_sale_day table.",
    queryParams: [
      { name: "saleDate", type: "string", required: false, description: "Exact date (YYYY-MM-DD)", example: "2026-11-01" },
      { name: "startDate", type: "string", required: false, description: "Range start date (YYYY-MM-DD)", example: "2026-11-01" },
      { name: "endDate", type: "string", required: false, description: "Range end date (YYYY-MM-DD)", example: "2026-11-30" },
      { name: "storeCode", type: "string", required: false, description: "Store branch code", example: "5095" },
      { name: "itemCode", type: "string", required: false, description: "Item code", example: "SKU1001" },
      { name: "page", type: "string", required: false, defaultValue: "1", description: "Page number", example: "1" },
      { name: "limit", type: "string", required: false, defaultValue: "100", description: "Rows per page", example: "100" }
    ],
    exampleRequest: {
      url: "/api/agg-sale-day?saleDate=2026-11-01&page=1&limit=50",
      curl: "curl -X GET \"http://localhost:5000/api/agg-sale-day?saleDate=2026-11-01&page=1&limit=50\""
    },
    exampleResponse: {
      success: true,
      data: [
        {
          id: 101,
          saleDate: "2026-11-01",
          storeCode: 5095,
          itemCode: "SKU1001",
          saleQty: 5,
          grossSaleValue: 12995,
          netSaleValue: 11695,
          marginPctInclCoupon: 42.5
        }
      ],
      total: 12400
    }
  },
  {
    module: "Daily Sales (AGG_SALE_DAY)",
    name: "Sync AGG Sale Day from External DB",
    method: "POST",
    endpoint: "/api/agg-sale-day/sync",
    description: "Extracts daily sales transactions from external Logic ERP database and populates local agg_sale_day table with duplicate prevention.",
    requestPayload: [
      { field: "startDate", type: "string", required: false, description: "Start date (YYYY-MM-DD)", example: "2026-11-01" },
      { field: "endDate", type: "string", required: false, description: "End date (YYYY-MM-DD)", example: "2026-11-30" },
      { field: "finYear", type: "string", required: false, description: "Financial year", example: "2026" },
      { field: "chunkDays", type: "number", required: false, defaultValue: "7", description: "Batch chunk size in days", example: 7 }
    ],
    headers: { "Content-Type": "application/json" },
    exampleRequest: {
      curl: "curl -X POST http://localhost:5000/api/agg-sale-day/sync -H \"Content-Type: application/json\" -d '{\"startDate\":\"2026-11-01\",\"endDate\":\"2026-11-10\"}'",
      body: { startDate: "2026-11-01", endDate: "2026-11-10", chunkDays: 5 }
    },
    exampleResponse: {
      success: true,
      message: "Daily sales sync completed",
      insertedCount: 94200,
      durationMs: 8120
    }
  },

  // ── 9. INGESTION, STOCK & SYNC ENGINES ───────────────────────────────────────
  {
    module: "Sync & Ingestion",
    name: "Sync Branch Master",
    method: "POST",
    endpoint: "/api/sync/branches",
    description: "Triggers extraction of store branches from external CPDB into local branch_master table.",
    requestPayload: [],
    exampleRequest: {
      curl: "curl -X POST http://localhost:5000/api/sync/branches"
    },
    exampleResponse: {
      success: true,
      message: "Branches synchronized successfully",
      syncedCount: 113
    }
  },
  {
    module: "Sync & Ingestion",
    name: "Sync Items Master",
    method: "POST",
    endpoint: "/api/sync/items",
    description: "Triggers extraction of item master catalogue, rates, categories, and vendors from external CPDB into local items table.",
    requestPayload: [],
    exampleRequest: {
      curl: "curl -X POST http://localhost:5000/api/sync/items"
    },
    exampleResponse: {
      success: true,
      message: "Items synchronized successfully",
      syncedCount: 85200
    }
  },
  {
    module: "Sync & Ingestion",
    name: "Trigger Stock Inventory Sync",
    method: "POST",
    endpoint: "/api/sync/stock",
    description: "Downloads daily stock inventory files via FTP or local path and updates current stock positions.",
    queryParams: [
      { name: "force", type: "boolean", required: false, defaultValue: "true", description: "Force re-sync even if file timestamp unchanged", example: "true" }
    ],
    exampleRequest: {
      curl: "curl -X POST http://localhost:5000/api/sync/stock?force=true"
    },
    exampleResponse: {
      success: true,
      message: "Stock sync completed successfully",
      recordsProcessed: 1420500
    }
  },
  {
    module: "Sync & Ingestion",
    name: "Trigger Full Sync All",
    method: "POST",
    endpoint: "/api/sync/all",
    description: "Sequential automated pipeline that runs Branch sync, Items master sync, and Stock inventory sync in one operation.",
    requestPayload: [],
    exampleRequest: {
      curl: "curl -X POST http://localhost:5000/api/sync/all"
    },
    exampleResponse: {
      success: true,
      message: "Full synchronization completed",
      branches: 113,
      items: 85200,
      stockRecords: 1420500
    }
  },
  {
    module: "Sync & Ingestion",
    name: "Get Sync Engine Status",
    method: "GET",
    endpoint: "/api/sync/status",
    description: "Returns health status of background sync scheduler, last sync times, and item/branch counts.",
    queryParams: [],
    exampleRequest: {
      url: "/api/sync/status",
      curl: "curl -X GET \"http://localhost:5000/api/sync/status\""
    },
    exampleResponse: {
      success: true,
      status: {
        schedulerRunning: true,
        lastBranchSync: "2026-11-12T02:00:00.000Z",
        lastItemSync: "2026-11-12T02:15:00.000Z",
        lastStockSync: "2026-11-12T02:30:00.000Z",
        branchCount: 113,
        itemCount: 85200
      }
    }
  },

  // ── 10. DATABASE EXPLORER & SERVER DIAGNOSTICS ──────────────────────────────
  {
    module: "Database Explorer",
    name: "External Server & Database Health",
    method: "GET",
    endpoint: "/api/external-server/status",
    description: "Pings external MSSQL databases (CPDB and Logic ERP) and returns pool stats, connection health, and IP routing diagnostics.",
    queryParams: [],
    exampleRequest: {
      url: "/api/external-server/status",
      curl: "curl -X GET \"http://localhost:5000/api/external-server/status\""
    },
    exampleResponse: {
      success: true,
      server: {
        host: "10.0.0.5",
        port: 1433,
        overallStatus: "connected",
        lastChecked: "2026-11-12T10:15:00.000Z"
      },
      databases: {
        cpdb: { name: "cpdb", isConnected: true, latencyMs: 2.4 },
        logic_db: { name: "logic_erp_2026", isConnected: true, latencyMs: 3.1 }
      }
    }
  },
  {
    module: "Database Explorer",
    name: "List Database Tables",
    method: "GET",
    endpoint: "/api/external-server/:database/tables",
    description: "Returns all tables, row counts, and storage space in the selected external database.",
    queryParams: [
      { name: "database", type: "string (path param)", required: true, description: "Database name (cpdb or logicDb)", example: "logicDb" }
    ],
    exampleRequest: {
      url: "/api/external-server/logicDb/tables",
      curl: "curl -X GET \"http://localhost:5000/api/external-server/logicDb/tables\""
    },
    exampleResponse: {
      success: true,
      database: "logicDb",
      tableCount: 84,
      tables: [
        { tableName: "SL_Txn2026", rowCount: 1850000, schema: "dbo" },
        { tableName: "SL_Head2026", rowCount: 450000, schema: "dbo" },
        { tableName: "Branch_Mst", rowCount: 113, schema: "dbo" }
      ]
    }
  },
  {
    module: "Database Explorer",
    name: "Table Details & Sample Data Preview",
    method: "GET",
    endpoint: "/api/external-server/:database/tables/:tableName",
    description: "Inspects schema columns, data types, primary keys, and previews 50 rows of real data from the external table.",
    queryParams: [
      { name: "database", type: "string (path param)", required: true, description: "Database name", example: "logicDb" },
      { name: "tableName", type: "string (path param)", required: true, description: "Table name", example: "Branch_Mst" }
    ],
    exampleRequest: {
      url: "/api/external-server/logicDb/tables/Branch_Mst",
      curl: "curl -X GET \"http://localhost:5000/api/external-server/logicDb/tables/Branch_Mst\""
    },
    exampleResponse: {
      success: true,
      tableName: "Branch_Mst",
      columns: [
        { column: "Branch_Code", type: "int", nullable: false },
        { column: "Branch_Name", type: "nvarchar(100)", nullable: true }
      ],
      sampleRows: [
        { Branch_Code: 5095, Branch_Name: "AJMER - MITTAL MALL" }
      ]
    }
  },
  {
    module: "Stock",
    name: "Sync Closing Stock From External Logic ERP",
    method: "POST",
    endpoint: "/api/stock/closing-stock/sync",
    description: "Extracts Closing Stock (Branch + Item + Godown) from Logic ERP database (STK_Dtxn) and saves it into the internal reporting DB closing_stock table, logging detailed data type analysis in console.",
    requestPayload: [
      { field: "reportEndDate", type: "string (YYYY-MM-DD)", required: false, description: "Closing stock end date (defaults to yesterday)", example: "2026-11-22" },
      { field: "branchFrom", type: "integer", required: false, description: "Starting branch code", example: 5003 },
      { field: "branchTo", type: "integer", required: false, description: "Ending branch code", example: 5003 },
      { field: "branches", type: "integer[]", required: false, description: "Array of branch codes", example: [5003] },
      { field: "items", type: "integer[]", required: false, description: "Array of item det codes (empty = all items)", example: [90034] },
      { field: "godowns", type: "integer[]", required: false, description: "Array of godown codes", example: [1, 23, 29] },
      { field: "finYear", type: "string", required: false, description: "Financial year suffix (e.g. 20262027)", example: "20262027" }
    ],
    exampleRequest: {
      url: "/api/stock/closing-stock/sync",
      body: {
        reportEndDate: "2026-11-22",
        branchFrom: 5003,
        branchTo: 5003,
        items: [90034],
        godowns: [1, 23, 29]
      },
      curl: "curl -X POST \"http://localhost:5000/api/stock/closing-stock/sync\" -H \"Content-Type: application/json\" -d '{\"branchFrom\": 5003, \"branchTo\": 5003, \"items\": [90034]}'"
    },
    exampleResponse: {
      success: true,
      message: "Successfully extracted 1 rows from external DB and saved 1 rows into reporting DB.",
      reportDate: "2026-11-22",
      rowsExtracted: 1,
      rowsSaved: 1,
      summary: {
        totalQty: 7,
        totalValBcp: 121.38,
        totalValSp: 353,
        uniqueBranches: 1,
        uniqueItems: 1
      }
    }
  },
  {
    module: "Stock",
    name: "Get Closing Stock From Reporting DB",
    method: "GET",
    endpoint: "/api/stock/closing-stock",
    description: "Retrieves synced Closing Stock records from the reporting DB with pagination and multi-column filtering.",
    queryParams: [
      { name: "reportDate", type: "string (YYYY-MM-DD)", required: false, description: "Closing stock date" },
      { name: "branchCode", type: "integer", required: false, description: "Store branch code" },
      { name: "userCode", type: "string", required: false, description: "Item Barcode / User Code" },
      { name: "itemDetCode", type: "integer", required: false, description: "Item Detail Code" },
      { name: "godownCode", type: "integer", required: false, description: "Godown Code" },
      { name: "page", type: "integer", required: false, description: "Page number (default 1)" },
      { name: "pageSize", type: "integer", required: false, description: "Page size (default 50)" }
    ],
    exampleRequest: {
      url: "/api/stock/closing-stock?reportDate=2026-11-22&branchCode=5003",
      curl: "curl -X GET \"http://localhost:5000/api/stock/closing-stock?reportDate=2026-11-22&branchCode=5003\""
    },
    exampleResponse: {
      success: true,
      page: 1,
      pageSize: 50,
      totalCount: 1,
      totalPages: 1,
      data: [
        {
          id: 1,
          report_date: "2026-11-22",
          branch_code: 5003,
          item_det_code: 90034,
          user_code: "MM00027911",
          godown_code: 1,
          godown_name: "MAIN",
          item_sp: 59,
          item_bcp: 16.62,
          cs_qty: 7,
          cs_val_bcp: 121.38,
          cs_val_sp: 353
        }
      ]
    }
  },
  {
    module: "Stock",
    name: "Sync Warehouse Inventory From External M99_Master DB",
    method: "POST",
    endpoint: "/api/stock/warehouse-inventory/sync",
    description: "Extracts Daily Warehouse Inventory (M99_Master.DailyWarehouseInventory + LOGICDBS99.Lot_Mst) grouped by Date, Branch, Godown, and Item_Det_Code, and saves it into daily_warehouse_inventory in internal reporting DB.",
    requestPayload: [
      { field: "closingDate", type: "string (YYYY-MM-DD)", required: false, description: "Closing inventory date (defaults to yesterday)", example: "2026-11-23" },
      { field: "retentionDays", type: "integer", required: false, description: "Rolling retention in days (defaults to 90)", example: 90 },
      { field: "branchCodes", type: "integer[]", required: false, description: "Specific branches (defaults to all)", example: [5001] },
      { field: "limit", type: "integer", required: false, description: "Row limit for testing", example: 100 }
    ],
    exampleRequest: {
      url: "/api/stock/warehouse-inventory/sync",
      body: {
        closingDate: "2026-11-23",
        retentionDays: 90
      },
      curl: "curl -X POST \"http://localhost:5000/api/stock/warehouse-inventory/sync\" -H \"Content-Type: application/json\" -d '{\"closingDate\": \"2026-11-23\"}'"
    },
    exampleResponse: {
      success: true,
      message: "Successfully synced 4,825 warehouse inventory rows for date 2026-11-23",
      closingDate: "2026-11-23",
      rowsExtracted: 4825,
      rowsSaved: 4825,
      summary: {
        totalWhClosingQty: 2122783,
        totalBinStock: 2063077,
        totalBalanceBinStock: 1629409,
        totalValBcp: 126792408.49,
        totalValCp: 140323935.02,
        totalValSp: 322776295.76,
        uniqueBranches: 1,
        uniqueItems: 4824
      }
    }
  },
  {
    module: "Stock",
    name: "Get Warehouse Inventory From Reporting DB",
    method: "GET",
    endpoint: "/api/stock/warehouse-inventory",
    description: "Retrieves synced Warehouse Inventory records from the reporting DB with pagination, totals, and multi-column filtering.",
    queryParams: [
      { name: "closingDate", type: "string (YYYY-MM-DD)", required: false, description: "Closing inventory date" },
      { name: "branchCode", type: "integer", required: false, description: "Warehouse branch code (e.g. 5001)" },
      { name: "itemCode", type: "string", required: false, description: "Item Barcode / SKU" },
      { name: "itemDetCode", type: "integer", required: false, description: "Item Detail Code" },
      { name: "godownCode", type: "integer", required: false, description: "Godown Code" },
      { name: "page", type: "integer", required: false, description: "Page number (default 1)" },
      { name: "pageSize", type: "integer", required: false, description: "Page size (default 100)" }
    ],
    exampleRequest: {
      url: "/api/stock/warehouse-inventory?closingDate=2026-11-23&branchCode=5001",
      curl: "curl -X GET \"http://localhost:5000/api/stock/warehouse-inventory?closingDate=2026-11-23&branchCode=5001\""
    },
    exampleResponse: {
      success: true,
      page: 1,
      pageSize: 100,
      totalRecords: 4825,
      summary: {
        totalWhClosingQty: 2122783,
        totalBinStock: 2063077,
        totalBalanceBinStock: 1629409,
        totalValBcp: 126792408.49,
        totalValCp: 140323935.02,
        totalValSp: 322776295.76
      },
      rows: []
    }
  },

  // ── PRICE RANGE MODULE ──────────────────────────────────────────────────────
  {
    module: "Reports",
    name: "Price Range - Item Details Report",
    method: "GET",
    endpoint: "/api/reports/price-range/item-details",
    description: "Fetches item-level Price Range details joining items, agg_sale_month (or agg_sale_day when date range is provided), and latest closing_stock / monthly_closing_stock with MRP bucket classification.",
    queryParams: [
      { name: "startDate", type: "string (YYYY-MM-DD)", required: false, description: "Optional start date for daily sales filtering" },
      { name: "endDate", type: "string (YYYY-MM-DD)", required: false, description: "Optional end date for daily sales & stock snapshot" },
      { name: "departments", type: "string | array", required: false, description: "Comma-separated or array of department names" },
      { name: "categories", type: "string | array", required: false, description: "Comma-separated or array of category names" },
      { name: "subcategories", type: "string | array", required: false, description: "Comma-separated or array of subcategory names" },
      { name: "priceRanges", type: "string | array", required: false, description: "MRP price range buckets (e.g. ₹0–50, >₹50–100, >₹100–200)" },
      { name: "sourcing", type: "string | array", required: false, description: "LOCAL or IMPORT" },
      { name: "page", type: "number", required: false, defaultValue: "1", description: "Page number for scroll pagination" },
      { name: "limit", type: "number", required: false, defaultValue: "500", description: "Rows per page (max 20000)" }
    ],
    exampleRequest: {
      url: "/api/reports/price-range/item-details?page=1&limit=500",
      curl: "curl -X GET \"http://localhost:5000/api/reports/price-range/item-details?page=1&limit=500\""
    },
    exampleResponse: {
      success: true,
      data: [],
      totalCount: 15000,
      page: 1,
      limit: 500,
      hasMore: true,
      summary: { totalSkuCount: 15000, totalSaleQty: 0, totalSaleValue: 0, totalStockQty: 0, totalStockValueCp: 0, totalStockValueSp: 0, rowCount: 15000 }
    }
  },

  // ── MONTHLY DCSI ASON & CLOSING STOCK DRILL-DOWN ────────────────────────────
  {
    module: "Reports",
    name: "Monthly DCSI Ason Report",
    method: "GET",
    endpoint: "/api/reports/monthly-dcsi-ason",
    description: "Monthly Department, Category, Subcategory, and Import/Local As-On report combining monthly_closing_stock, agg_sale_month, and agg_sale_day.",
    queryParams: [
      { name: "branches", type: "string | array", required: false, description: "Filter by branch codes" },
      { name: "states", type: "string | array", required: false, description: "Filter by states" },
      { name: "cities", type: "string | array", required: false, description: "Filter by cities" },
      { name: "departments", type: "string | array", required: false, description: "Filter by departments" },
      { name: "categories", type: "string | array", required: false, description: "Filter by categories" },
      { name: "subcategories", type: "string | array", required: false, description: "Filter by subcategories" },
      { name: "sourcing", type: "string | array", required: false, description: "LOCAL or IMPORT" },
      { name: "page", type: "number", required: false, defaultValue: "1", description: "Page number" },
      { name: "limit", type: "number", required: false, defaultValue: "500", description: "Rows per page" }
    ],
    exampleRequest: {
      url: "/api/reports/monthly-dcsi-ason?page=1&limit=500",
      curl: "curl -X GET \"http://localhost:5000/api/reports/monthly-dcsi-ason?page=1&limit=500\""
    },
    exampleResponse: { success: true, data: { rows: [], summaryMetrics: {} } }
  },
  {
    module: "Reports",
    name: "Export Monthly DCSI Ason Excel",
    method: "GET",
    endpoint: "/api/reports/monthly-dcsi-ason/export-excel",
    description: "Exports the Monthly DCSI Ason report as a formatted Excel (.xlsx) workbook.",
    queryParams: [
      { name: "branches", type: "string | array", required: false, description: "Filter by branch codes" },
      { name: "states", type: "string | array", required: false, description: "Filter by states" },
      { name: "cities", type: "string | array", required: false, description: "Filter by cities" },
      { name: "departments", type: "string | array", required: false, description: "Filter by departments" },
      { name: "categories", type: "string | array", required: false, description: "Filter by categories" },
      { name: "subcategories", type: "string | array", required: false, description: "Filter by subcategories" },
      { name: "sourcing", type: "string | array", required: false, description: "LOCAL or IMPORT" }
    ],
    exampleRequest: {
      url: "/api/reports/monthly-dcsi-ason/export-excel",
      curl: "curl -X GET \"http://localhost:5000/api/reports/monthly-dcsi-ason/export-excel\" -o monthly_dcsi_ason.xlsx"
    },
    exampleResponse: { file: "monthly_dcsi_ason.xlsx" }
  },
  {
    module: "Reports",
    name: "Branch-Wise Monthly Closing Stock",
    method: "GET",
    endpoint: "/api/reports/branch-closing-stock",
    description: "Branch-level monthly closing stock summary across branches.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Target month (YYYY-MM)" },
      { name: "branches", type: "string | array", required: false, description: "Filter by branch codes" },
      { name: "departments", type: "string | array", required: false, description: "Filter by departments" },
      { name: "categories", type: "string | array", required: false, description: "Filter by categories" },
      { name: "subcategories", type: "string | array", required: false, description: "Filter by subcategories" }
    ],
    exampleRequest: {
      url: "/api/reports/branch-closing-stock",
      curl: "curl -X GET \"http://localhost:5000/api/reports/branch-closing-stock\""
    },
    exampleResponse: { success: true, data: [] }
  },
  {
    module: "Reports",
    name: "Branch Item-Wise Monthly Closing Stock",
    method: "GET",
    endpoint: "/api/reports/branch-closing-stock/:branchCode/items",
    description: "Item-level monthly closing stock drill-down for a specific branch.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Target month (YYYY-MM)" },
      { name: "departments", type: "string | array", required: false, description: "Filter by departments" },
      { name: "categories", type: "string | array", required: false, description: "Filter by categories" },
      { name: "subcategories", type: "string | array", required: false, description: "Filter by subcategories" },
      { name: "page", type: "number", required: false, defaultValue: "1", description: "Page number" },
      { name: "limit", type: "number", required: false, defaultValue: "100", description: "Items per page" }
    ],
    exampleRequest: {
      url: "/api/reports/branch-closing-stock/5003/items?page=1&limit=100",
      curl: "curl -X GET \"http://localhost:5000/api/reports/branch-closing-stock/5003/items?page=1&limit=100\""
    },
    exampleResponse: { success: true, data: [] }
  },
  {
    module: "Reports",
    name: "Export Branch Closing Stock Excel",
    method: "GET",
    endpoint: "/api/reports/branch-closing-stock/export-excel",
    description: "Exports Branch-Wise Monthly Closing Stock report to Excel.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Target month (YYYY-MM)" },
      { name: "branchCode", type: "number", required: false, description: "Optional single branch code" },
      { name: "branches", type: "string | array", required: false, description: "Filter by branch codes" },
      { name: "departments", type: "string | array", required: false, description: "Filter by departments" }
    ],
    exampleRequest: {
      url: "/api/reports/branch-closing-stock/export-excel",
      curl: "curl -X GET \"http://localhost:5000/api/reports/branch-closing-stock/export-excel\" -o branch_closing_stock.xlsx"
    },
    exampleResponse: { file: "branch_closing_stock.xlsx" }
  },
  {
    module: "Reports",
    name: "Closing Stock Dimension Summary",
    method: "GET",
    endpoint: "/api/reports/closing-stock/:dimension",
    description: "Monthly closing stock summary grouped by dimension (department, subcategory, or scheme).",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Target month (YYYY-MM)" },
      { name: "branches", type: "string | array", required: false, description: "Filter by branch codes" },
      { name: "departments", type: "string | array", required: false, description: "Filter by departments" },
      { name: "categories", type: "string | array", required: false, description: "Filter by categories" },
      { name: "subcategories", type: "string | array", required: false, description: "Filter by subcategories" }
    ],
    exampleRequest: {
      url: "/api/reports/closing-stock/department",
      curl: "curl -X GET \"http://localhost:5000/api/reports/closing-stock/department\""
    },
    exampleResponse: { success: true, data: [] }
  },
  {
    module: "Reports",
    name: "Closing Stock Dimension Items Drill-Down",
    method: "GET",
    endpoint: "/api/reports/closing-stock/:dimension/items",
    description: "Item-level closing stock drill-down for a specific dimension value.",
    queryParams: [
      { name: "groupKey", type: "string", required: true, description: "Selected dimension group key (e.g. MEN)" },
      { name: "monthYear", type: "string", required: false, description: "Target month (YYYY-MM)" },
      { name: "page", type: "number", required: false, defaultValue: "1", description: "Page number" },
      { name: "limit", type: "number", required: false, defaultValue: "100", description: "Items per page" }
    ],
    exampleRequest: {
      url: "/api/reports/closing-stock/department/items?groupKey=MEN&page=1&limit=100",
      curl: "curl -X GET \"http://localhost:5000/api/reports/closing-stock/department/items?groupKey=MEN&page=1&limit=100\""
    },
    exampleResponse: { success: true, data: [] }
  },
  {
    module: "Reports",
    name: "Export Closing Stock Dimension Excel",
    method: "GET",
    endpoint: "/api/reports/closing-stock/:dimension/export-excel",
    description: "Exports dimension-wise closing stock summary to Excel.",
    queryParams: [
      { name: "groupKey", type: "string", required: false, description: "Optional dimension group key" },
      { name: "monthYear", type: "string", required: false, description: "Target month (YYYY-MM)" },
      { name: "branches", type: "string | array", required: false, description: "Filter by branch codes" }
    ],
    exampleRequest: {
      url: "/api/reports/closing-stock/department/export-excel",
      curl: "curl -X GET \"http://localhost:5000/api/reports/closing-stock/department/export-excel\" -o closing_stock_dimension.xlsx"
    },
    exampleResponse: { file: "closing_stock_dimension.xlsx" }
  },

  // ── ADDITIONAL REPORTS & TARGETS ────────────────────────────────────────────
  {
    module: "Reports",
    name: "Scheme Master Report",
    method: "GET",
    endpoint: "/api/reports/scheme-report",
    description: "Returns active promotional schemes and offer mappings from scheme_master.",
    queryParams: [
      { name: "branchCode", type: "number", required: false, description: "Filter by branch code" },
      { name: "schmType", type: "string", required: false, description: "Filter by scheme type" },
      { name: "search", type: "string", required: false, description: "Search scheme name or item code" }
    ],
    exampleRequest: {
      url: "/api/reports/scheme-report",
      curl: "curl -X GET \"http://localhost:5000/api/reports/scheme-report\""
    },
    exampleResponse: { success: true, data: [] }
  },
  {
    module: "Reports",
    name: "All Subcategories Mapped by Category",
    method: "GET",
    endpoint: "/api/reports/subcategories",
    description: "Returns distinct subcategories grouped/mapped to parent categories for cascading filter dropdowns.",
    exampleRequest: {
      url: "/api/reports/subcategories",
      curl: "curl -X GET \"http://localhost:5000/api/reports/subcategories\""
    },
    exampleResponse: { success: true, data: [] }
  },
  {
    module: "Reports",
    name: "Export Generic Report Excel",
    method: "GET",
    endpoint: "/api/reports/export-excel",
    description: "Exports report data to Excel.",
    exampleRequest: {
      url: "/api/reports/export-excel",
      curl: "curl -X GET \"http://localhost:5000/api/reports/export-excel\" -o report.xlsx"
    },
    exampleResponse: { file: "report.xlsx" }
  },
  {
    module: "Reports",
    name: "Day-Wise Store Sale Report",
    method: "GET",
    endpoint: "/api/reports/day-wise-store-sale",
    description: "Retrieves day-wise store sales summary for a target month.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Target month (e.g. OCT-2026 or 2026-10)" },
      { name: "finYear", type: "string", required: false, description: "Financial year (e.g. 20262027)" },
      { name: "startDate", type: "string (YYYY-MM-DD)", required: false, description: "Start date" },
      { name: "endDate", type: "string (YYYY-MM-DD)", required: false, description: "End date" },
      { name: "branches", type: "string | array", required: false, description: "Filter by branch codes" },
      { name: "regions", type: "string | array", required: false, description: "Filter by regions" }
    ],
    exampleRequest: {
      url: "/api/reports/day-wise-store-sale?monthYear=2026-12",
      curl: "curl -X GET \"http://localhost:5000/api/reports/day-wise-store-sale?monthYear=2026-12\""
    },
    exampleResponse: { success: true, data: [] }
  },
  {
    module: "Reports",
    name: "Sync Day-Wise Store Sale",
    method: "POST",
    endpoint: "/api/reports/day-wise-store-sale/sync",
    description: "Triggers sync of day-wise store sales from Logic ERP into reporting DB.",
    requestPayload: [
      { field: "monthYear", type: "string", required: false, description: "Target month (YYYY-MM)", example: "2026-12" },
      { field: "finYear", type: "string", required: false, description: "Financial year", example: "20262027" }
    ],
    exampleRequest: {
      url: "/api/reports/day-wise-store-sale/sync",
      body: { monthYear: "2026-12", finYear: "20262027" },
      curl: "curl -X POST \"http://localhost:5000/api/reports/day-wise-store-sale/sync\" -H \"Content-Type: application/json\" -d '{\"monthYear\":\"2026-12\"}'"
    },
    exampleResponse: { success: true }
  },
  {
    module: "Reports",
    name: "Get Target Achievement",
    method: "GET",
    endpoint: "/api/reports/target-achievement",
    description: "Fetches subcategory target vs achievement metrics.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Target month" },
      { name: "branchCode", type: "number | array", required: false, description: "Branch codes" },
      { name: "department", type: "string | array", required: false, description: "Departments" },
      { name: "category", type: "string | array", required: false, description: "Categories" },
      { name: "subCategory", type: "string | array", required: false, description: "Subcategories" },
      { name: "startDate", type: "string (YYYY-MM-DD)", required: false, description: "Start date" },
      { name: "endDate", type: "string (YYYY-MM-DD)", required: false, description: "End date" }
    ],
    exampleRequest: {
      url: "/api/reports/target-achievement",
      curl: "curl -X GET \"http://localhost:5000/api/reports/target-achievement\""
    },
    exampleResponse: { success: true, data: [] }
  },
  {
    module: "Reports",
    name: "Save Target Config",
    method: "POST",
    endpoint: "/api/reports/target-config",
    description: "Saves target configuration settings.",
    requestPayload: [
      { field: "monthYear", type: "string", required: true, description: "Target month", example: "DEC-2026" },
      { field: "date", type: "string", required: true, description: "Target reference date", example: "2026-12-07" },
      { field: "totalTarget", type: "number", required: true, description: "Total target value", example: 5000000 },
      { field: "totalDays", type: "number", required: true, description: "Total days in target period", example: 31 },
      { field: "noOfDaysGone", type: "number", required: true, description: "Elapsed days", example: 7 },
      { field: "departmentTargets", type: "array", required: true, description: "Array of { department, contributionPercent, ttlQty?, ttlValue? }" }
    ],
    exampleRequest: {
      url: "/api/reports/target-config",
      body: { monthYear: "DEC-2026", date: "2026-12-07", totalTarget: 5000000, totalDays: 31, noOfDaysGone: 7, departmentTargets: [{ department: "MEN", contributionPercent: 40 }] },
      curl: "curl -X POST \"http://localhost:5000/api/reports/target-config\" -H \"Content-Type: application/json\" -d '{\"monthYear\":\"DEC-2026\",\"date\":\"2026-12-07\",\"totalTarget\":5000000,\"totalDays\":31,\"noOfDaysGone\":7,\"departmentTargets\":[]}'"
    },
    exampleResponse: { success: true }
  },
  {
    module: "Reports",
    name: "List Store Achievements",
    method: "GET",
    endpoint: "/api/reports/store-achievements",
    description: "Lists synced store achievements from store_achievements.",
    exampleRequest: {
      url: "/api/reports/store-achievements",
      curl: "curl -X GET \"http://localhost:5000/api/reports/store-achievements\""
    },
    exampleResponse: { success: true, data: [] }
  },
  {
    module: "Reports",
    name: "Get Store Target Branches",
    method: "GET",
    endpoint: "/api/reports/store-targets/branches",
    description: "Returns branch list eligible for store targets.",
    exampleRequest: {
      url: "/api/reports/store-targets/branches",
      curl: "curl -X GET \"http://localhost:5000/api/reports/store-targets/branches\""
    },
    exampleResponse: { success: true, branches: [] }
  },

  // ── AGG_SALE_MONTH & AGG_SALE_DAY EXTRAS ────────────────────────────────────
  {
    module: "AGG_SALE_MONTH",
    name: "Export AGG_SALE_MONTH Excel",
    method: "GET",
    endpoint: "/api/agg-sale-month/export",
    description: "Exports monthly aggregated sales data to Excel.",
    exampleRequest: {
      url: "/api/agg-sale-month/export",
      curl: "curl -X GET \"http://localhost:5000/api/agg-sale-month/export\" -o agg_sale_month.xlsx"
    },
    exampleResponse: { file: "agg_sale_month.xlsx" }
  },
  {
    module: "AGG_SALE_DAY",
    name: "Export AGG_SALE_DAY Excel",
    method: "GET",
    endpoint: "/api/agg-sale-day/export",
    description: "Exports daily aggregated sales data to Excel.",
    exampleRequest: {
      url: "/api/agg-sale-day/export",
      curl: "curl -X GET \"http://localhost:5000/api/agg-sale-day/export\" -o agg_sale_day.xlsx"
    },
    exampleResponse: { file: "agg_sale_day.xlsx" }
  },
  {
    module: "AGG_SALE_DAY",
    name: "Get AGG_SALE_DAY Sync Status",
    method: "GET",
    endpoint: "/api/agg-sale-day/status",
    description: "Returns sync status and row counts for agg_sale_day.",
    exampleRequest: {
      url: "/api/agg-sale-day/status",
      curl: "curl -X GET \"http://localhost:5000/api/agg-sale-day/status\""
    },
    exampleResponse: { success: true, status: {} }
  },
  {
    module: "AGG_SALE_DAY",
    name: "Cleanup Old AGG_SALE_DAY Rows",
    method: "POST",
    endpoint: "/api/agg-sale-day/cleanup",
    description: "Purges agg_sale_day rows older than the configured retention window.",
    exampleRequest: {
      url: "/api/agg-sale-day/cleanup",
      curl: "curl -X POST \"http://localhost:5000/api/agg-sale-day/cleanup\""
    },
    exampleResponse: { success: true }
  },

  // ── SYNC & PIPELINE MONITORING ──────────────────────────────────────────────
  {
    module: "Sync",
    name: "Get Data Sync Summary",
    method: "GET",
    endpoint: "/api/sync/summary",
    description: "Returns row counts, date coverage, and sync status for all 11 reporting datasets.",
    exampleRequest: {
      url: "/api/sync/summary",
      curl: "curl -X GET \"http://localhost:5000/api/sync/summary\""
    },
    exampleResponse: { success: true, datasets: [] }
  },
  {
    module: "Sync",
    name: "Get Active Sync Locks",
    method: "GET",
    endpoint: "/api/sync/active",
    description: "Lists currently running sync locks.",
    exampleRequest: {
      url: "/api/sync/active",
      curl: "curl -X GET \"http://localhost:5000/api/sync/active\""
    },
    exampleResponse: { success: true, active: [] }
  },
  {
    module: "Sync",
    name: "Sync Scheme Master",
    method: "POST",
    endpoint: "/api/sync/schemes",
    description: "Syncs scheme master records from Logic ERP.",
    exampleRequest: {
      url: "/api/sync/schemes",
      curl: "curl -X POST \"http://localhost:5000/api/sync/schemes\""
    },
    exampleResponse: { success: true }
  },
  {
    module: "Sync",
    name: "Trigger Sync By Dataset Key",
    method: "POST",
    endpoint: "/api/sync/trigger/:key",
    description: "Triggers manual sync for a specific dataset key (branches, items, schemes, stock, store_achievements, day_wise_store_sales, agg_sale_month, agg_sale_day, closing_stock, monthly_closing_stock, warehouse_inventory).",
    requestPayload: [
      { field: "date", type: "string (YYYY-MM-DD)", required: false, description: "Target date for closing_stock / warehouse_inventory", example: "2026-12-06" },
      { field: "startDate", type: "string (YYYY-MM-DD)", required: false, description: "Start date for agg_sale_day", example: "2026-12-01" },
      { field: "endDate", type: "string (YYYY-MM-DD)", required: false, description: "End date for agg_sale_day", example: "2026-12-06" },
      { field: "monthYear", type: "string", required: false, description: "Target month (e.g. DEC-2026 or 2026-12)", example: "2026-12" },
      { field: "force", type: "boolean", required: false, defaultValue: "false", description: "Force re-sync of completed scopes", example: false }
    ],
    exampleRequest: {
      url: "/api/sync/trigger/agg_sale_month",
      body: { force: false },
      curl: "curl -X POST \"http://localhost:5000/api/sync/trigger/agg_sale_month\" -H \"Content-Type: application/json\" -d '{\"force\":false}'"
    },
    exampleResponse: { success: true }
  },
  {
    module: "Sync",
    name: "Get Sync Pipeline Status",
    method: "GET",
    endpoint: "/api/sync/pipeline",
    description: "Returns live sync pipeline stage status and active checkpoints.",
    exampleRequest: {
      url: "/api/sync/pipeline",
      curl: "curl -X GET \"http://localhost:5000/api/sync/pipeline\""
    },
    exampleResponse: { success: true }
  },
  {
    module: "Sync",
    name: "Get Stuck Sync Stages",
    method: "GET",
    endpoint: "/api/sync/pipeline/stuck",
    description: "Returns any sync stages or checkpoints that appear stalled.",
    exampleRequest: {
      url: "/api/sync/pipeline/stuck",
      curl: "curl -X GET \"http://localhost:5000/api/sync/pipeline/stuck\""
    },
    exampleResponse: { success: true, stuck: [] }
  },
  {
    module: "Sync",
    name: "Get Pipeline Branch Issues",
    method: "GET",
    endpoint: "/api/sync/pipeline/branches",
    description: "Lists branch-level failures from closing stock / warehouse inventory syncs.",
    queryParams: [
      { name: "syncKey", type: "string", required: false, description: "Filter by sync key (e.g. closing_stock)" },
      { name: "scopeKey", type: "string", required: false, description: "Filter by scope key (date or monthYear)" },
      { name: "status", type: "string", required: false, description: "Filter by status (e.g. FAILED)" },
      { name: "limit", type: "number", required: false, defaultValue: "200", description: "Max rows" }
    ],
    exampleRequest: {
      url: "/api/sync/pipeline/branches?limit=200",
      curl: "curl -X GET \"http://localhost:5000/api/sync/pipeline/branches?limit=200\""
    },
    exampleResponse: { success: true, issues: [] }
  },
  {
    module: "Sync",
    name: "Get Sync Pipeline History",
    method: "GET",
    endpoint: "/api/sync/pipeline/history",
    description: "Returns historical sync stage run logs.",
    queryParams: [
      { name: "stageKey", type: "string", required: false, description: "Filter by stage key" },
      { name: "status", type: "string", required: false, description: "Filter by status" },
      { name: "triggerType", type: "string", required: false, description: "AUTO or MANUAL" },
      { name: "limit", type: "number", required: false, defaultValue: "50", description: "Max rows" }
    ],
    exampleRequest: {
      url: "/api/sync/pipeline/history?limit=50",
      curl: "curl -X GET \"http://localhost:5000/api/sync/pipeline/history?limit=50\""
    },
    exampleResponse: { success: true, history: [] }
  },
  {
    module: "Sync",
    name: "Get Sync Pipeline Health",
    method: "GET",
    endpoint: "/api/sync/pipeline/health",
    description: "Returns overall health summary for the automated sync scheduler.",
    exampleRequest: {
      url: "/api/sync/pipeline/health",
      curl: "curl -X GET \"http://localhost:5000/api/sync/pipeline/health\""
    },
    exampleResponse: { success: true, healthy: true }
  },

  // ── STOCK UPLOADS & LISTS ───────────────────────────────────────────────────
  {
    module: "Stock",
    name: "Get Stock Reports List",
    method: "GET",
    endpoint: "/api/stock",
    description: "Retrieves paginated daily stock reports.",
    exampleRequest: {
      url: "/api/stock",
      curl: "curl -X GET \"http://localhost:5000/api/stock\""
    },
    exampleResponse: { success: true, data: [] }
  },
  {
    module: "Stock",
    name: "Get Monthly Sale Reports List",
    method: "GET",
    endpoint: "/api/stock/monthly-sale",
    description: "Retrieves paginated monthly stock & sale records.",
    exampleRequest: {
      url: "/api/stock/monthly-sale",
      curl: "curl -X GET \"http://localhost:5000/api/stock/monthly-sale\""
    },
    exampleResponse: { success: true, data: [] }
  },
  {
    module: "Stock",
    name: "Trigger FTP Stock Sync",
    method: "POST",
    endpoint: "/api/stock/sync-ftp",
    description: "Triggers daily stock import from FTP.",
    requestPayload: [
      { field: "clearOld", type: "boolean", required: false, defaultValue: "false", description: "Clear existing stock records before import", example: false }
    ],
    exampleRequest: {
      url: "/api/stock/sync-ftp",
      body: { clearOld: false },
      curl: "curl -X POST \"http://localhost:5000/api/stock/sync-ftp\" -H \"Content-Type: application/json\" -d '{\"clearOld\":false}'"
    },
    exampleResponse: { success: true }
  },
  {
    module: "Stock",
    name: "Trigger Local Stock Import",
    method: "POST",
    endpoint: "/api/stock/import-local",
    description: "Imports stock data from a local file path.",
    requestPayload: [
      { field: "filePath", type: "string", required: true, description: "Absolute local path to Excel/CSV file", example: "/path/to/stock.xlsx" },
      { field: "clearOld", type: "boolean", required: false, defaultValue: "false", description: "Clear existing stock records before import", example: false }
    ],
    exampleRequest: {
      url: "/api/stock/import-local",
      body: { filePath: "/path/to/stock.xlsx", clearOld: false },
      curl: "curl -X POST \"http://localhost:5000/api/stock/import-local\" -H \"Content-Type: application/json\" -d '{\"filePath\":\"/path/to/stock.xlsx\"}'"
    },
    exampleResponse: { success: true }
  },
  {
    module: "Stock",
    name: "Upload Stock File",
    method: "POST",
    endpoint: "/api/stock/upload",
    description: "Uploads and imports a stock Excel/CSV file.",
    exampleRequest: {
      url: "/api/stock/upload",
      curl: "curl -X POST \"http://localhost:5000/api/stock/upload\" -F \"file=@stock.xlsx\""
    },
    exampleResponse: { success: true }
  },
  {
    module: "Stock",
    name: "Upload Targets File",
    method: "POST",
    endpoint: "/api/stock/upload-targets",
    description: "Uploads subcategory targets Excel file.",
    exampleRequest: {
      url: "/api/stock/upload-targets",
      curl: "curl -X POST \"http://localhost:5000/api/stock/upload-targets\" -F \"file=@targets.xlsx\""
    },
    exampleResponse: { success: true }
  },
  {
    module: "Stock",
    name: "Upload Day-Wise Store Sales",
    method: "POST",
    endpoint: "/api/stock/upload-day-wise-store-sales",
    description: "Uploads day-wise store sales Excel file.",
    exampleRequest: {
      url: "/api/stock/upload-day-wise-store-sales",
      curl: "curl -X POST \"http://localhost:5000/api/stock/upload-day-wise-store-sales\" -F \"file=@sales.xlsx\""
    },
    exampleResponse: { success: true }
  },
  {
    module: "Stock",
    name: "Upload Monthly Sale File",
    method: "POST",
    endpoint: "/api/stock/upload-monthly-sale",
    description: "Uploads monthly stock & sale Excel file.",
    exampleRequest: {
      url: "/api/stock/upload-monthly-sale",
      curl: "curl -X POST \"http://localhost:5000/api/stock/upload-monthly-sale\" -F \"file=@monthly_sale.xlsx\""
    },
    exampleResponse: { success: true }
  },
  {
    module: "Stock",
    name: "Get Stock Upload Progress",
    method: "GET",
    endpoint: "/api/stock/upload-progress/:importId",
    description: "Returns import progress for an active upload job.",
    exampleRequest: {
      url: "/api/stock/upload-progress/123",
      curl: "curl -X GET \"http://localhost:5000/api/stock/upload-progress/123\""
    },
    exampleResponse: { success: true, progress: 100 }
  },

  // ── EXTERNAL SERVER & API CATALOG ───────────────────────────────────────────
  {
    module: "External Server",
    name: "Test Custom Database Connection",
    method: "POST",
    endpoint: "/api/external-server/test-connection",
    description: "Tests connectivity to a custom SQL Server host/database.",
    requestPayload: [
      { field: "host", type: "string", required: false, description: "SQL Server hostname or IP" },
      { field: "port", type: "number", required: false, description: "SQL Server port (default 1433)", example: 1433 },
      { field: "user", type: "string", required: false, description: "SQL Server username" },
      { field: "password", type: "string", required: false, description: "SQL Server password" },
      { field: "database", type: "string", required: false, description: "Target database name" },
      { field: "encrypt", type: "boolean", required: false, description: "Enable TLS encryption", example: false },
      { field: "trustServerCertificate", type: "boolean", required: false, description: "Trust self-signed cert", example: true }
    ],
    exampleRequest: {
      url: "/api/external-server/test-connection",
      body: { host: "127.0.0.1", port: 1433, database: "LOGICDBS99", encrypt: false, trustServerCertificate: true },
      curl: "curl -X POST \"http://localhost:5000/api/external-server/test-connection\" -H \"Content-Type: application/json\" -d '{\"host\":\"127.0.0.1\",\"port\":1433}'"
    },
    exampleResponse: { success: true }
  },
  {
    module: "API Catalog",
    name: "Get API Catalog",
    method: "GET",
    endpoint: "/api/api-catalog",
    description: "Lists all documented APIs in the catalog with module/method/search filters.",
    queryParams: [
      { name: "search", type: "string", required: false, description: "Search endpoint, name, or description" },
      { name: "module", type: "string", required: false, description: "Filter by module name" },
      { name: "method", type: "string", required: false, description: "Filter by HTTP method (GET, POST, DELETE, PUT)" }
    ],
    exampleRequest: {
      url: "/api/api-catalog",
      curl: "curl -X GET \"http://localhost:5000/api/api-catalog\""
    },
    exampleResponse: { success: true, apis: [], stats: {} }
  },
  {
    module: "API Catalog",
    name: "Sync API Catalog to DB",
    method: "POST",
    endpoint: "/api/api-catalog/sync",
    description: "Upserts all API definitions from catalogData into the api_catalog database table.",
    exampleRequest: {
      url: "/api/api-catalog/sync",
      curl: "curl -X POST \"http://localhost:5000/api/api-catalog/sync\""
    },
    exampleResponse: { success: true, syncedCount: 91 }
  },
  {
    module: "Reports",
    name: "Debug Raw Logic Query",
    method: "GET",
    endpoint: "/api/reports/debug-raw-logic-query",
    description: "Diagnostic endpoint to inspect raw Logic ERP query output for store achievements.",
    exampleRequest: {
      url: "/api/reports/debug-raw-logic-query",
      curl: "curl -X GET \"http://localhost:5000/api/reports/debug-raw-logic-query\""
    },
    exampleResponse: { success: true, data: [] }
  },
  {
    module: "Stock & Targets",
    name: "Get Store Targets (Stock Alias)",
    method: "GET",
    endpoint: "/api/stock/store-targets",
    description: "Lists store monthly targets via the /api/stock mount.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Filter by month-year (e.g. OCT-2026)" }
    ],
    exampleRequest: {
      url: "/api/stock/store-targets?monthYear=OCT-2026",
      curl: "curl -X GET \"http://localhost:5000/api/stock/store-targets?monthYear=OCT-2026\""
    },
    exampleResponse: { success: true, data: [] }
  },
  {
    module: "Stock & Targets",
    name: "Save Store Target (Stock Alias)",
    method: "POST",
    endpoint: "/api/stock/store-targets",
    description: "Creates or updates a store monthly target via the /api/stock mount.",
    requestPayload: [
      { field: "monthYear", type: "string", required: true, description: "Target month-year" },
      { field: "branchCode", type: "number", required: true, description: "Branch code" },
      { field: "target", type: "number", required: true, description: "Target amount" }
    ],
    exampleRequest: {
      url: "/api/stock/store-targets",
      body: { monthYear: "OCT-2026", branchCode: 5010, target: 5000000 }
    },
    exampleResponse: { success: true }
  },
  {
    module: "Stock & Targets",
    name: "Delete Store Target (Stock Alias)",
    method: "DELETE",
    endpoint: "/api/stock/store-targets/:id",
    description: "Deletes a store target record by ID via the /api/stock mount.",
    exampleRequest: {
      url: "/api/stock/store-targets/1",
      curl: "curl -X DELETE \"http://localhost:5000/api/stock/store-targets/1\""
    },
    exampleResponse: { success: true }
  },
  {
    module: "Stock & Targets",
    name: "Get Store Target Branches (Stock Alias)",
    method: "GET",
    endpoint: "/api/stock/store-targets/branches",
    description: "Lists branches available for store target configuration via the /api/stock mount.",
    exampleRequest: {
      url: "/api/stock/store-targets/branches",
      curl: "curl -X GET \"http://localhost:5000/api/stock/store-targets/branches\""
    },
    exampleResponse: { success: true, data: [] }
  },
  {
    module: "Stock & Targets",
    name: "Download Store Targets Template (Stock Alias)",
    method: "GET",
    endpoint: "/api/stock/store-targets/template",
    description: "Downloads the Excel template for bulk store target uploads via the /api/stock mount.",
    exampleRequest: {
      url: "/api/stock/store-targets/template",
      curl: "curl -X GET \"http://localhost:5000/api/stock/store-targets/template\""
    },
    exampleResponse: { file: "store_targets_template.xlsx" }
  },
  {
    module: "Stock & Targets",
    name: "Upload Store Targets Excel (Stock Alias)",
    method: "POST",
    endpoint: "/api/stock/upload-store-targets",
    description: "Bulk uploads store monthly targets from an Excel file via the /api/stock mount.",
    exampleRequest: {
      url: "/api/stock/upload-store-targets",
      curl: "curl -X POST -F \"file=@targets.xlsx\" \"http://localhost:5000/api/stock/upload-store-targets\""
    },
    exampleResponse: { success: true, imported: 113 }
  },
  {
    module: "Stock & Targets",
    name: "Sync Store Achievements (Stock Alias)",
    method: "POST",
    endpoint: "/api/stock/store-achievements/sync",
    description: "Syncs store sales achievements from Logic ERP via the /api/stock mount.",
    requestPayload: [
      { field: "monthYear", type: "string", required: true, description: "Target month-year" },
      { field: "startDate", type: "string", required: true, description: "Start date (YYYY-MM-DD)" },
      { field: "endDate", type: "string", required: true, description: "End date (YYYY-MM-DD)" }
    ],
    exampleRequest: {
      url: "/api/stock/store-achievements/sync",
      body: { monthYear: "OCT-2026", startDate: "2026-10-01", endDate: "2026-10-31" }
    },
    exampleResponse: { success: true, count: 113 }
  },
  {
    module: "Reports",
    name: "Item-Wise Daily Opening Stock, Sale & Discount",
    method: "GET",
    endpoint: "/api/reports/day-wise-opening-stock-sale",
    description: "Returns item-wise day-by-day opening stock qty & value, sales qty & value, and discount.",
    queryParams: [
      { name: "startDate", type: "string", required: false, description: "Start date (YYYY-MM-DD)" },
      { name: "endDate", type: "string", required: false, description: "End date (YYYY-MM-DD)" },
      { name: "branches", type: "string", required: false, description: "Comma-separated branch codes" },
      { name: "departments", type: "string", required: false, description: "Comma-separated departments" },
      { name: "categories", type: "string", required: false, description: "Comma-separated categories" },
      { name: "subcategories", type: "string", required: false, description: "Comma-separated subcategories" },
      { name: "sourcing", type: "string", required: false, description: "IMPORT or LOCAL" },
      { name: "search", type: "string", required: false, description: "Item code or name search" },
      { name: "page", type: "number", required: false, description: "Page number" },
      { name: "limit", type: "number", required: false, description: "Rows per page" }
    ],
    exampleRequest: {
      url: "/api/reports/day-wise-opening-stock-sale?startDate=2026-12-01&endDate=2026-12-09&page=1&limit=50",
      curl: "curl -X GET \"http://localhost:5000/api/reports/day-wise-opening-stock-sale?startDate=2026-12-01&endDate=2026-12-09\""
    },
    exampleResponse: { success: true, days: [], rows: [], summaryMetrics: {} }
  },
  {
    module: "Reports",
    name: "Export Item-Wise Daily Opening Stock, Sale & Discount Excel",
    method: "GET",
    endpoint: "/api/reports/day-wise-opening-stock-sale/export-excel",
    description: "Exports the item-wise day-by-day opening stock, sales, stock value, and discount report to Excel.",
    exampleRequest: {
      url: "/api/reports/day-wise-opening-stock-sale/export-excel?startDate=2026-12-01&endDate=2026-12-09",
      curl: "curl -X GET \"http://localhost:5000/api/reports/day-wise-opening-stock-sale/export-excel\""
    },
    exampleResponse: { file: "day_wise_opening_stock_sale_item_wise.xlsx" }
  },

  // ── AUTHENTICATION (SESSION, PASSWORD & ROLES) ────────────────────────────
  {
    module: "Authentication",
    name: "List Active Roles (Auth)",
    method: "GET",
    endpoint: "/api/auth/roles",
    description: "Returns available login roles and their display labels from the roles table for login/user forms.",
    exampleRequest: {
      url: "/api/auth/roles",
      curl: "curl -X GET http://localhost:5000/api/auth/roles"
    },
    exampleResponse: {
      success: true,
      data: [
        { code: "ADMIN", label: "Administrator", badgeTone: "rose", permissions: ["*"] }
      ]
    },
    dataSource: {
      summary: "Reads configured roles from the `roles` table in internal `reporting_db`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "roles", role: "Role definitions & permissions", columns: "id, code, label, description, permissions, badge_tone" }
      ]
    }
  },
  {
    module: "Authentication",
    name: "Get Current Authenticated User",
    method: "GET",
    endpoint: "/api/auth/me",
    description: "Validates the JWT Bearer token and returns the current user's profile, role, and resolved permissions.",
    headers: { Authorization: "Bearer <token>" },
    exampleRequest: {
      url: "/api/auth/me",
      curl: "curl -X GET http://localhost:5000/api/auth/me -H \"Authorization: Bearer <token>\""
    },
    exampleResponse: {
      success: true,
      user: {
        id: 1,
        name: "Administrator",
        email: "admin@99",
        role: "ADMIN",
        permissions: ["*"]
      }
    },
    dataSource: {
      summary: "Queries `users` joined with `roles` in internal `reporting_db` for the authenticated user ID.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "users", role: "User account profile", columns: "id, name, email, role, is_active" },
        { database: "Internal DB (reporting_db)", table: "roles", role: "Role permissions lookup", columns: "code, label, permissions" }
      ]
    }
  },
  {
    module: "Authentication",
    name: "Change Current User Password",
    method: "POST",
    endpoint: "/api/auth/change-password",
    description: "Allows an authenticated user to verify their current password and update it to a new password.",
    headers: { "Content-Type": "application/json", Authorization: "Bearer <token>" },
    requestPayload: [
      { field: "currentPassword", type: "string", required: true, description: "Existing password for verification", example: "admin123" },
      { field: "newPassword", type: "string", required: true, description: "New password (minimum 6 characters)", example: "newpass123" }
    ],
    exampleRequest: {
      url: "/api/auth/change-password",
      curl: "curl -X POST http://localhost:5000/api/auth/change-password -H \"Authorization: Bearer <token>\" -H \"Content-Type: application/json\" -d '{\"currentPassword\":\"admin123\",\"newPassword\":\"newpass123\"}'",
      body: { currentPassword: "admin123", newPassword: "newpass123" }
    },
    exampleResponse: {
      success: true,
      message: "Password updated successfully"
    },
    dataSource: {
      summary: "Verifies `currentPassword` against `users.password` and updates `users.password` in `reporting_db`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "users", role: "User credentials", columns: "id, password, updated_at" }
      ]
    }
  },
  {
    module: "Authentication",
    name: "User Logout",
    method: "POST",
    endpoint: "/api/auth/logout",
    description: "Logs out the current session and returns confirmation for client-side token/session cleanup.",
    headers: { Authorization: "Bearer <token>" },
    exampleRequest: {
      url: "/api/auth/logout",
      curl: "curl -X POST http://localhost:5000/api/auth/logout -H \"Authorization: Bearer <token>\""
    },
    exampleResponse: {
      success: true,
      message: "Logged out successfully"
    }
  },

  // ── USER MANAGEMENT MODULE ────────────────────────────────────────────────
  {
    module: "User Management",
    name: "List Users",
    method: "GET",
    endpoint: "/api/users",
    description: "Lists all application users with optional search and role filtering (requires Admin/User Management permission).",
    headers: { Authorization: "Bearer <token>" },
    queryParams: [
      { name: "search", type: "string", required: false, description: "Filter by name or email" },
      { name: "role", type: "string", required: false, description: "Filter by role code (e.g. ADMIN, MANAGER)" }
    ],
    exampleRequest: {
      url: "/api/users?search=&role=",
      curl: "curl -X GET http://localhost:5000/api/users -H \"Authorization: Bearer <token>\""
    },
    exampleResponse: {
      success: true,
      message: "Users fetched successfully",
      data: [
        { id: 1, name: "Administrator", email: "admin@99", role: "ADMIN", isActive: true }
      ]
    },
    dataSource: {
      summary: "Queries `users` table in internal `reporting_db` with optional search/role filters.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "users", role: "Application user accounts", columns: "id, name, email, password, role, is_active, created_at, updated_at" }
      ]
    }
  },
  {
    module: "User Management",
    name: "Create User",
    method: "POST",
    endpoint: "/api/users",
    description: "Creates a new application user with name, email, password, assigned role, and active status.",
    headers: { "Content-Type": "application/json", Authorization: "Bearer <token>" },
    requestPayload: [
      { field: "name", type: "string", required: true, description: "Full name (min 2 chars)", example: "Store Manager" },
      { field: "email", type: "string", required: true, description: "Unique login email/username", example: "manager@99" },
      { field: "password", type: "string", required: true, description: "Password (min 6 chars)", example: "manager123" },
      { field: "role", type: "string", required: true, description: "Role code from Role Master", example: "MANAGER" },
      { field: "isActive", type: "boolean", required: false, defaultValue: "true", description: "Whether account is active", example: true }
    ],
    exampleRequest: {
      url: "/api/users",
      curl: "curl -X POST http://localhost:5000/api/users -H \"Authorization: Bearer <token>\" -H \"Content-Type: application/json\" -d '{\"name\":\"Store Manager\",\"email\":\"manager@99\",\"password\":\"manager123\",\"role\":\"MANAGER\",\"isActive\":true}'",
      body: { name: "Store Manager", email: "manager@99", password: "manager123", role: "MANAGER", isActive: true }
    },
    exampleResponse: {
      success: true,
      message: "User created successfully",
      data: { id: 2, name: "Store Manager", email: "manager@99", role: "MANAGER", isActive: true }
    }
  },
  {
    module: "User Management",
    name: "Update User",
    method: "PATCH",
    endpoint: "/api/users/:id",
    description: "Updates an existing user's profile, role, active status, or password by user ID.",
    headers: { "Content-Type": "application/json", Authorization: "Bearer <token>" },
    requestPayload: [
      { field: "name", type: "string", required: false, description: "Updated display name", example: "Store Manager" },
      { field: "email", type: "string", required: false, description: "Updated email/username", example: "manager@99" },
      { field: "role", type: "string", required: false, description: "Updated role code", example: "MANAGER" },
      { field: "isActive", type: "boolean", required: false, description: "Enable or disable account", example: true },
      { field: "password", type: "string", required: false, description: "New password (min 6 chars)", example: "newpass123" }
    ],
    exampleRequest: {
      url: "/api/users/2",
      curl: "curl -X PATCH http://localhost:5000/api/users/2 -H \"Authorization: Bearer <token>\" -H \"Content-Type: application/json\" -d '{\"role\":\"ADMIN\",\"isActive\":true}'",
      body: { role: "ADMIN", isActive: true }
    },
    exampleResponse: {
      success: true,
      message: "User updated successfully"
    }
  },
  {
    module: "User Management",
    name: "Delete User",
    method: "DELETE",
    endpoint: "/api/users/:id",
    description: "Deletes a user account by ID (prevents deleting the currently logged-in user).",
    headers: { Authorization: "Bearer <token>" },
    exampleRequest: {
      url: "/api/users/2",
      curl: "curl -X DELETE http://localhost:5000/api/users/2 -H \"Authorization: Bearer <token>\""
    },
    exampleResponse: {
      success: true,
      message: "User deleted successfully"
    }
  },

  // ── ROLE MANAGEMENT MODULE ────────────────────────────────────────────────
  {
    module: "Role Management",
    name: "List Roles",
    method: "GET",
    endpoint: "/api/roles",
    description: "Lists all roles configured in Role Master along with their assigned permissions and user counts.",
    headers: { Authorization: "Bearer <token>" },
    exampleRequest: {
      url: "/api/roles",
      curl: "curl -X GET http://localhost:5000/api/roles -H \"Authorization: Bearer <token>\""
    },
    exampleResponse: {
      success: true,
      message: "Roles fetched successfully",
      data: [
        { id: 1, code: "ADMIN", label: "Administrator", permissions: ["*"], badgeTone: "rose", userCount: 1 }
      ]
    },
    dataSource: {
      summary: "Reads `roles` and aggregates user counts from `users` in internal `reporting_db`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "roles", role: "Role definitions & module permissions", columns: "id, code, label, description, permissions, badge_tone" },
        { database: "Internal DB (reporting_db)", table: "users", role: "Assigned user count per role", columns: "role" }
      ]
    }
  },
  {
    module: "Role Management",
    name: "List Permission Catalog",
    method: "GET",
    endpoint: "/api/roles/permissions",
    description: "Returns the structured catalog of all navigation/module permissions available for role assignment.",
    headers: { Authorization: "Bearer <token>" },
    exampleRequest: {
      url: "/api/roles/permissions",
      curl: "curl -X GET http://localhost:5000/api/roles/permissions -H \"Authorization: Bearer <token>\""
    },
    exampleResponse: {
      success: true,
      message: "Permissions catalog fetched successfully",
      data: []
    }
  },
  {
    module: "Role Management",
    name: "Create Role",
    method: "POST",
    endpoint: "/api/roles",
    description: "Creates a new custom role with a unique role code, display label, badge tone, and module permissions.",
    headers: { "Content-Type": "application/json", Authorization: "Bearer <token>" },
    requestPayload: [
      { field: "code", type: "string", required: true, description: "Unique uppercase role code", example: "INVENTORY_LEAD" },
      { field: "label", type: "string", required: true, description: "Human-readable role name", example: "Inventory Lead" },
      { field: "description", type: "string", required: false, description: "Optional role description", example: "Access to inventory and stock reports" },
      { field: "permissions", type: "string[]", required: true, description: "Array of granted permission keys", example: ["inventory.closing_stock", "inventory.price_range"] },
      { field: "badgeTone", type: "string", required: false, defaultValue: "teal", description: "Badge color: teal | rose | indigo | emerald | amber", example: "teal" }
    ],
    exampleRequest: {
      url: "/api/roles",
      curl: "curl -X POST http://localhost:5000/api/roles -H \"Authorization: Bearer <token>\" -H \"Content-Type: application/json\" -d '{\"code\":\"INVENTORY_LEAD\",\"label\":\"Inventory Lead\",\"permissions\":[\"inventory.closing_stock\"],\"badgeTone\":\"teal\"}'",
      body: { code: "INVENTORY_LEAD", label: "Inventory Lead", permissions: ["inventory.closing_stock"], badgeTone: "teal" }
    },
    exampleResponse: {
      success: true,
      message: "Role created successfully"
    }
  },
  {
    module: "Role Management",
    name: "Update Role",
    method: "PATCH",
    endpoint: "/api/roles/:id",
    description: "Updates an existing role's label, description, module permissions, or badge tone.",
    headers: { "Content-Type": "application/json", Authorization: "Bearer <token>" },
    requestPayload: [
      { field: "label", type: "string", required: false, description: "Updated role display name", example: "Inventory Lead" },
      { field: "description", type: "string", required: false, description: "Updated description", example: "Updated scope" },
      { field: "permissions", type: "string[]", required: false, description: "Updated array of permission keys", example: ["inventory.closing_stock"] },
      { field: "badgeTone", type: "string", required: false, description: "Badge color: teal | rose | indigo | emerald | amber", example: "indigo" }
    ],
    exampleRequest: {
      url: "/api/roles/2",
      curl: "curl -X PATCH http://localhost:5000/api/roles/2 -H \"Authorization: Bearer <token>\" -H \"Content-Type: application/json\" -d '{\"label\":\"Senior Inventory Lead\"}'",
      body: { label: "Senior Inventory Lead" }
    },
    exampleResponse: {
      success: true,
      message: "Role updated successfully"
    }
  },
  {
    module: "Role Management",
    name: "Delete Role",
    method: "DELETE",
    endpoint: "/api/roles/:id",
    description: "Deletes a custom role by ID when no users are assigned to it.",
    headers: { Authorization: "Bearer <token>" },
    exampleRequest: {
      url: "/api/roles/2",
      curl: "curl -X DELETE http://localhost:5000/api/roles/2 -H \"Authorization: Bearer <token>\""
    },
    exampleResponse: {
      success: true,
      message: "Role deleted successfully"
    }
  },

  // ── PRICE RANGE SUMMARY & SALES COMPARISON REPORTS ────────────────────────
  {
    module: "Reports",
    name: "Price Range - Subcategory Price Summary",
    method: "GET",
    endpoint: "/api/reports/price-range/subcategory-summary",
    description: "Aggregates SKU count, sales qty/value, and closing stock qty/value (CP & SP) grouped by Department, Category, Subcategory, and MRP Price Range.",
    queryParams: [
      { name: "startDate", type: "string", required: false, description: "Start date (YYYY-MM-DD) for agg_sale_day" },
      { name: "endDate", type: "string", required: false, description: "End date (YYYY-MM-DD) for agg_sale_day & stock snapshot" },
      { name: "departments", type: "string", required: false, description: "Comma-separated departments" },
      { name: "categories", type: "string", required: false, description: "Comma-separated categories" },
      { name: "subcategories", type: "string", required: false, description: "Comma-separated subcategories" },
      { name: "priceRanges", type: "string", required: false, description: "Comma-separated MRP price range buckets" },
      { name: "sourcing", type: "string", required: false, description: "IMPORT or LOCAL" },
      { name: "page", type: "number", required: false, description: "Page number" },
      { name: "limit", type: "number", required: false, description: "Rows per page" }
    ],
    exampleRequest: {
      url: "/api/reports/price-range/subcategory-summary?page=1&limit=100",
      curl: "curl -X GET \"http://localhost:5000/api/reports/price-range/subcategory-summary?page=1&limit=100\""
    },
    exampleResponse: { success: true, rows: [], totalCount: 0, summary: {} },
    dataSource: {
      summary: "Queries `items`, `agg_sale_month`/`agg_sale_day`, and `closing_stock`/`monthly_closing_stock` in internal `reporting_db`, aggregating by (Department, Category, Subcategory, Price Range).",
      tables: [
        { database: "Internal DB (reporting_db)", table: "items", role: "Master item hierarchy & MRP", columns: "item_code, department, category, sub_category, exp_imp_sur, mrp" },
        { database: "Internal DB (reporting_db)", table: "agg_sale_month / agg_sale_day", role: "Sales qty & value", columns: "item_code, sale_qty, net_sale_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "closing_stock / monthly_closing_stock", role: "Stock qty & CP/SP values", columns: "user_code, cs_qty, cs_val_bcp, cs_val_sp" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Price Range - Department Price Summary",
    method: "GET",
    endpoint: "/api/reports/price-range/department-summary",
    description: "Aggregates SKU count, sales qty/value, and closing stock qty/value (CP & SP) grouped by Department and MRP Price Range.",
    queryParams: [
      { name: "startDate", type: "string", required: false, description: "Start date (YYYY-MM-DD)" },
      { name: "endDate", type: "string", required: false, description: "End date (YYYY-MM-DD)" },
      { name: "departments", type: "string", required: false, description: "Comma-separated departments" },
      { name: "categories", type: "string", required: false, description: "Comma-separated categories" },
      { name: "subcategories", type: "string", required: false, description: "Comma-separated subcategories" },
      { name: "priceRanges", type: "string", required: false, description: "Comma-separated MRP price range buckets" },
      { name: "sourcing", type: "string", required: false, description: "IMPORT or LOCAL" },
      { name: "page", type: "number", required: false, description: "Page number" },
      { name: "limit", type: "number", required: false, description: "Rows per page" }
    ],
    exampleRequest: {
      url: "/api/reports/price-range/department-summary?page=1&limit=100",
      curl: "curl -X GET \"http://localhost:5000/api/reports/price-range/department-summary?page=1&limit=100\""
    },
    exampleResponse: { success: true, rows: [], totalCount: 0, summary: {} },
    dataSource: {
      summary: "Queries `items`, `agg_sale_month`/`agg_sale_day`, and `closing_stock`/`monthly_closing_stock` in internal `reporting_db`, aggregating by (Department, Price Range).",
      tables: [
        { database: "Internal DB (reporting_db)", table: "items", role: "Department & MRP bucket source", columns: "item_code, department, exp_imp_sur, mrp" },
        { database: "Internal DB (reporting_db)", table: "agg_sale_month / agg_sale_day", role: "Sales qty & value", columns: "item_code, sale_qty, net_sale_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "closing_stock / monthly_closing_stock", role: "Stock qty & CP/SP values", columns: "user_code, cs_qty, cs_val_bcp, cs_val_sp" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Sale Comparison Y-to-Y (Branch & Department Wise)",
    method: "GET",
    endpoint: "/api/reports/sales/dept-comparison",
    description: "Returns dynamic multi-year month-to-month sales, margin, and YoY growth comparison grouped by Branch and Department.",
    queryParams: [
      { name: "month", type: "number", required: false, description: "Calendar month (1-12), defaults to latest/current" },
      { name: "years", type: "number", required: false, description: "Number of years to compare (e.g. 2, 3, 4)" },
      { name: "branches", type: "string", required: false, description: "Comma-separated branch codes" },
      { name: "departments", type: "string", required: false, description: "Comma-separated departments" },
      { name: "sourcing", type: "string", required: false, description: "IMPORT or LOCAL" }
    ],
    exampleRequest: {
      url: "/api/reports/sales/dept-comparison?month=11&years=3",
      curl: "curl -X GET \"http://localhost:5000/api/reports/sales/dept-comparison?month=11&years=3\""
    },
    exampleResponse: { success: true, data: { rows: [], years: [], month: 11 } },
    dataSource: {
      summary: "Combines historical month totals from `agg_sale_month` with current-month MTD totals from `agg_sale_day`, joined with `items` and `branch_master`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_month", role: "Historical monthly sales & margin", columns: "fin_year_month, store_code, item_code, net_sale_incl_coupon, margin_value_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "agg_sale_day", role: "Current month MTD sales & margin", columns: "sale_date, store_code, item_code, net_sale_incl_coupon, margin_value_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "items & branch_master", role: "Department, sourcing & branch attributes", columns: "item_code, department, exp_imp_sur, branch_code, branch_name" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Same Month Last Year vs Current Year Sale Comparison (Subcategory)",
    method: "GET",
    endpoint: "/api/reports/sales/subcat-comparison",
    description: "Returns dynamic multi-year same-month sales comparison grouped by Branch, Department, Category, and Subcategory.",
    queryParams: [
      { name: "month", type: "number", required: false, description: "Calendar month (1-12)" },
      { name: "years", type: "number", required: false, description: "Number of years to compare (e.g. 2, 3, 4)" },
      { name: "branches", type: "string", required: false, description: "Comma-separated branch codes" },
      { name: "departments", type: "string", required: false, description: "Comma-separated departments" },
      { name: "categories", type: "string", required: false, description: "Comma-separated categories" },
      { name: "subcategories", type: "string", required: false, description: "Comma-separated subcategories" },
      { name: "sourcing", type: "string", required: false, description: "IMPORT or LOCAL" }
    ],
    exampleRequest: {
      url: "/api/reports/sales/subcat-comparison?month=11&years=3",
      curl: "curl -X GET \"http://localhost:5000/api/reports/sales/subcat-comparison?month=11&years=3\""
    },
    exampleResponse: { success: true, data: { rows: [], years: [], month: 11 } },
    dataSource: {
      summary: "Combines historical month totals from `agg_sale_month` with current-month MTD totals from `agg_sale_day`, grouped by Branch/Department/Category/Subcategory.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_month", role: "Historical monthly sales", columns: "fin_year_month, store_code, item_code, net_sale_incl_coupon, margin_value_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "agg_sale_day", role: "Current month MTD sales", columns: "sale_date, store_code, item_code, net_sale_incl_coupon, margin_value_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "items & branch_master", role: "Hierarchy & branch attributes", columns: "item_code, department, category, sub_category, branch_code, branch_name" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Vendor Wise Same Month Last Year vs Current Year Sale Comparison",
    method: "GET",
    endpoint: "/api/reports/sales/vendor-comparison",
    description: "Returns dynamic multi-year same-month sales and margin comparison grouped by Vendor/Supplier and Branch.",
    queryParams: [
      { name: "month", type: "number", required: false, description: "Calendar month (1-12)" },
      { name: "years", type: "number", required: false, description: "Number of years to compare (e.g. 2, 3, 4)" },
      { name: "branches", type: "string", required: false, description: "Comma-separated branch codes" },
      { name: "departments", type: "string", required: false, description: "Comma-separated departments" },
      { name: "sourcing", type: "string", required: false, description: "IMPORT or LOCAL" }
    ],
    exampleRequest: {
      url: "/api/reports/sales/vendor-comparison?month=11&years=3",
      curl: "curl -X GET \"http://localhost:5000/api/reports/sales/vendor-comparison?month=11&years=3\""
    },
    exampleResponse: { success: true, data: { rows: [], years: [], month: 11 } },
    dataSource: {
      summary: "Combines historical month totals from `agg_sale_month` with current-month MTD totals from `agg_sale_day`, joined with `items` (vendor/supplier) and `branch_master`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_month", role: "Historical monthly sales & margin", columns: "fin_year_month, store_code, item_code, net_sale_incl_coupon, margin_value_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "agg_sale_day", role: "Current month MTD sales & margin", columns: "sale_date, store_code, item_code, net_sale_incl_coupon, margin_value_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "items & branch_master", role: "Vendor/supplier & branch attributes", columns: "item_code, supplier_name, department, branch_code, branch_name" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Local Import - MTD Sale & Closing Stock",
    method: "GET",
    endpoint: "/api/reports/import-local-sale-stock",
    description: "Returns live sub-category wise MTD sales qty & value and latest closing stock qty & SP value grouped by Department, Category, Subcategory, and Import/Local.",
    queryParams: [
      { name: "startDate", type: "string", required: false, description: "Start date (YYYY-MM-DD), defaults to 1st of latest sale month" },
      { name: "endDate", type: "string", required: false, description: "End date (YYYY-MM-DD), defaults to latest sale_date" },
      { name: "branches", type: "string", required: false, description: "Comma-separated branch codes" },
      { name: "departments", type: "string", required: false, description: "Comma-separated departments" },
      { name: "categories", type: "string", required: false, description: "Comma-separated categories" },
      { name: "subcategories", type: "string", required: false, description: "Comma-separated subcategories" },
      { name: "sourcing", type: "string", required: false, description: "IMPORT or LOCAL" },
      { name: "itemCode", type: "string", required: false, description: "Item code or name filter" }
    ],
    exampleRequest: {
      url: "/api/reports/import-local-sale-stock",
      curl: "curl -X GET \"http://localhost:5000/api/reports/import-local-sale-stock\""
    },
    exampleResponse: { success: true, rows: [], summary: {}, meta: {} },
    dataSource: {
      summary: "Joins `items`, `agg_sale_day` (MTD), and `closing_stock` (latest snapshot <= endDate, fallback `monthly_closing_stock`) in internal `reporting_db`, grouped by (Department, Category, Subcategory, Import/Local).",
      tables: [
        { database: "Internal DB (reporting_db)", table: "items", role: "Department/Category/Subcategory & Import/Local flag", columns: "item_code, department, category, sub_category, exp_imp_sur" },
        { database: "Internal DB (reporting_db)", table: "agg_sale_day", role: "MTD sales qty & net sale value", columns: "sale_date, store_code, item_code, sale_qty, net_sale_incl_coupon" },
        { database: "Internal DB (reporting_db)", table: "closing_stock", role: "Latest closing stock qty & SP value", columns: "report_date, branch_code, user_code, cs_qty, cs_val_sp" }
      ]
    }
  },
  {
    module: "Oracle Item Master",
    name: "Get Oracle Item Master Data",
    method: "GET",
    endpoint: "/api/oracle-item-master",
    description: "Returns paginated Oracle Item Master rows with role-based allowedColumns, summary counts, and filter options.",
    queryParams: [
      { name: "page", type: "number", required: false, description: "Page number (default 1)" },
      { name: "limit", type: "number", required: false, description: "Rows per page (default 100, max 1000)" },
      { name: "itemType", type: "string", required: false, description: "Filter by tab: trading or non_trading" },
      { name: "departments", type: "string", required: false, description: "Comma-separated departments" },
      { name: "brands", type: "string", required: false, description: "Comma-separated brands" },
      { name: "statuses", type: "string", required: false, description: "Comma-separated item statuses" },
      { name: "impLocals", type: "string", required: false, description: "Comma-separated sourcing values" }
    ],
    exampleRequest: {
      url: "/api/oracle-item-master?page=1&limit=100&itemType=trading",
      curl: "curl -X GET \"http://localhost:5000/api/oracle-item-master?page=1&limit=100&itemType=trading\""
    },
    exampleResponse: { success: true, data: [], totalRecords: 0, page: 1, limit: 100, allowedColumns: null },
    dataSource: {
      summary: "Reads `oracle_item_master` in `reporting_db` with role-based column projection and 5m cached metadata.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "oracle_item_master", role: "Item master records", columns: "id, itm_item_number, item_name, item_type, effi_brand, ..." }
      ]
    }
  },
  {
    module: "Oracle Item Master",
    name: "Get Oracle Item Master Sync Status",
    method: "GET",
    endpoint: "/api/oracle-item-master/status",
    description: "Returns total records, last sync timestamp, upload batch ID, and active sync state for Oracle Item Master.",
    exampleRequest: {
      url: "/api/oracle-item-master/status",
      curl: "curl -X GET \"http://localhost:5000/api/oracle-item-master/status\""
    },
    exampleResponse: { success: true, status: { totalRecords: 0, lastSyncedAt: null, isSyncing: false } },
    dataSource: {
      summary: "Queries `oracle_item_master` and `sync_logs` in `reporting_db`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "oracle_item_master", role: "Record count & latest sync timestamp" }
      ]
    }
  },
  {
    module: "Oracle Item Master",
    name: "Sync Oracle Item Master",
    method: "POST",
    endpoint: "/api/oracle-item-master/sync",
    description: "Fetches all pages from the external Market99 Oracle Item Master API and bulk-syncs into `oracle_item_master`.",
    exampleRequest: {
      url: "/api/oracle-item-master/sync",
      curl: "curl -X POST \"http://localhost:5000/api/oracle-item-master/sync\""
    },
    exampleResponse: { success: true, totalSyncedRows: 0, totalPages: 0, durationMs: 0 },
    dataSource: {
      summary: "Syncs Market99 Oracle Item Master API into `oracle_item_master` and invalidates metadata cache.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "oracle_item_master", role: "Bulk-inserted Oracle item master rows" }
      ]
    }
  },
  {
    module: "Oracle Item Master",
    name: "Export Oracle Item Master Excel",
    method: "GET",
    endpoint: "/api/oracle-item-master/export",
    description: "Streams filtered Oracle Item Master data directly from SQL Server into a styled Excel (.xlsx) file respecting role-based column access and applied filters.",
    queryParams: [
      { name: "itemType", type: "string", required: false, description: "trading or non_trading" },
      { name: "departments", type: "string", required: false, description: "Comma-separated departments" },
      { name: "brands", type: "string", required: false, description: "Comma-separated brands" },
      { name: "statuses", type: "string", required: false, description: "Comma-separated statuses" },
      { name: "impLocals", type: "string", required: false, description: "Comma-separated sourcing values" }
    ],
    exampleRequest: {
      url: "/api/oracle-item-master/export?itemType=trading",
      curl: "curl -X GET \"http://localhost:5000/api/oracle-item-master/export?itemType=trading\" -o oracle.xlsx"
    },
    exampleResponse: { note: "Binary .xlsx stream" },
    dataSource: {
      summary: "Streams selected columns from `oracle_item_master` using shared `mssql` pool into `ExcelJS.stream.xlsx.WorkbookWriter`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "oracle_item_master", role: "Streamed export rows" }
      ]
    }
  },
  {
    module: "Oracle Item Master",
    name: "Get Oracle Column Access Config",
    method: "GET",
    endpoint: "/api/oracle-item-master/column-access",
    description: "Returns allowed columns for the authenticated user's role (and full role config for ADMIN).",
    exampleRequest: {
      url: "/api/oracle-item-master/column-access",
      curl: "curl -X GET \"http://localhost:5000/api/oracle-item-master/column-access\" -H \"Authorization: Bearer <token>\""
    },
    exampleResponse: { success: true, allowedColumns: [], config: { defaultNonAdminColumns: [], roleColumns: {} } },
    dataSource: {
      summary: "Reads `oracle_item_master_role_columns` from `column_visibility` in `reporting_db`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "column_visibility", role: "Role-based column access JSON" }
      ]
    }
  },
  {
    module: "Oracle Item Master",
    name: "Save Oracle Column Access Config",
    method: "PUT",
    endpoint: "/api/oracle-item-master/column-access",
    description: "Admin-only endpoint to update allowed Oracle Item Master columns for DEFAULT_NON_ADMIN or a specific role.",
    requestPayload: [
      { field: "role", type: "string", required: true, description: "Target role code or DEFAULT_NON_ADMIN" },
      { field: "allowedColumns", type: "string[] | null", required: true, description: "Allowed field names or null for unrestricted" }
    ],
    exampleRequest: {
      url: "/api/oracle-item-master/column-access",
      curl: "curl -X PUT \"http://localhost:5000/api/oracle-item-master/column-access\" -H \"Authorization: Bearer <token>\" -H \"Content-Type: application/json\" -d '{\"role\":\"DEFAULT_NON_ADMIN\",\"allowedColumns\":[\"itmItemNumber\",\"itemName\"]}'"
    },
    exampleResponse: { success: true, message: "Column access updated successfully." },
    dataSource: {
      summary: "Upserts `oracle_item_master_role_columns` in `column_visibility`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "column_visibility", role: "Persisted column access settings" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Branch-Wise Monthly Sale Summary",
    method: "GET",
    endpoint: "/api/reports/branch-monthly-sale",
    description: "Returns branch-level monthly sales aggregated from `agg_sale_month` (Qty, Gross, Discount, Net Sale, COGS, Margin, Margin %).",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Month in MMM-YYYY or YYYYMM format" },
      { name: "branches", type: "string", required: false, description: "Comma-separated branch codes" },
      { name: "states", type: "string", required: false, description: "Comma-separated states" },
      { name: "cities", type: "string", required: false, description: "Comma-separated cities" }
    ],
    exampleRequest: {
      url: "/api/reports/branch-monthly-sale",
      curl: "curl -X GET \"http://localhost:5000/api/reports/branch-monthly-sale\""
    },
    exampleResponse: { success: true, data: { monthYear: "DEC-2026", rows: [], summaryMetrics: {} } },
    dataSource: {
      summary: "Joins `agg_sale_month`, `branch_master`, and `items` in `reporting_db`, cached in `summaryCache`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_month", role: "Monthly sales metrics" },
        { database: "Internal DB (reporting_db)", table: "branch_master", role: "Branch attributes" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Branch Item-Wise Monthly Sale Drill-Down",
    method: "GET",
    endpoint: "/api/reports/branch-monthly-sale/:branchCode/items",
    description: "Returns paginated item-wise monthly sales for a specific branch with item, department, category, status, and sourcing filters.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Month in MMM-YYYY or YYYYMM format" },
      { name: "page", type: "number", required: false, description: "Page number (default 1)" },
      { name: "limit", type: "number", required: false, description: "Rows per page (default 100, max 2000)" },
      { name: "departments", type: "string", required: false, description: "Comma-separated departments" },
      { name: "categories", type: "string", required: false, description: "Comma-separated categories" },
      { name: "subcategories", type: "string", required: false, description: "Comma-separated subcategories" },
      { name: "status", type: "string", required: false, description: "Item status filter" },
      { name: "sourcing", type: "string", required: false, description: "LOCAL or IMPORT" },
      { name: "itemCode", type: "string", required: false, description: "Item code filter" }
    ],
    exampleRequest: {
      url: "/api/reports/branch-monthly-sale/101/items?page=1&limit=100",
      curl: "curl -X GET \"http://localhost:5000/api/reports/branch-monthly-sale/101/items?page=1&limit=100\""
    },
    exampleResponse: { success: true, data: { branch: {}, rows: [], summaryMetrics: {} } },
    dataSource: {
      summary: "Queries `agg_sale_month` joined with `items` and `branch_master` using `OFFSET/FETCH`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_month", role: "Branch item monthly sales" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Export Branch-Wise Monthly Sale Excel",
    method: "GET",
    endpoint: "/api/reports/branch-monthly-sale/export-excel",
    description: "Streams Branch-Wise Monthly Sale (or Branch Item-Wise drill-down when branchCode is given) as an Excel (.xlsx) file.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Month filter" },
      { name: "branchCode", type: "number", required: false, description: "Optional branch code for item-level export" }
    ],
    exampleRequest: {
      url: "/api/reports/branch-monthly-sale/export-excel",
      curl: "curl -X GET \"http://localhost:5000/api/reports/branch-monthly-sale/export-excel\" -o branch-monthly-sale.xlsx"
    },
    exampleResponse: { note: "Binary .xlsx stream" },
    dataSource: {
      summary: "Streams `branch-monthly-sale` data into `ExcelJS.stream.xlsx.WorkbookWriter`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_month", role: "Exported monthly sales" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Monthly Sale Report With Qty & Value",
    method: "GET",
    endpoint: "/api/reports/monthly-sale-report",
    description: "Returns paginated monthly sale report with Qty, Gross Sale, Discount, Net Sale Value, COGS, Margin, and Margin % from `agg_sale_month`.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Month in MMM-YYYY or YYYYMM format" },
      { name: "page", type: "number", required: false, description: "Page number (default 1)" },
      { name: "limit", type: "number", required: false, description: "Rows per page (default 500, max 2000)" },
      { name: "branches", type: "string", required: false, description: "Comma-separated branch codes" },
      { name: "departments", type: "string", required: false, description: "Comma-separated departments" },
      { name: "categories", type: "string", required: false, description: "Comma-separated categories" },
      { name: "subcategories", type: "string", required: false, description: "Comma-separated subcategories" },
      { name: "itemCode", type: "string", required: false, description: "Item code filter" }
    ],
    exampleRequest: {
      url: "/api/reports/monthly-sale-report?page=1&limit=500",
      curl: "curl -X GET \"http://localhost:5000/api/reports/monthly-sale-report?page=1&limit=500\""
    },
    exampleResponse: { success: true, data: { monthYear: "DEC-2026", rows: [], summary: {} } },
    dataSource: {
      summary: "Queries `agg_sale_month` joined with `branch_master` and `items` with `summaryCache`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_month", role: "Monthly qty and value metrics" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Export Monthly Sale Report Excel",
    method: "GET",
    endpoint: "/api/reports/monthly-sale-report/export-excel",
    description: "Streams Monthly Sale Report With Qty & Value as an Excel (.xlsx) file.",
    queryParams: [
      { name: "monthYear", type: "string", required: false, description: "Month filter" }
    ],
    exampleRequest: {
      url: "/api/reports/monthly-sale-report/export-excel",
      curl: "curl -X GET \"http://localhost:5000/api/reports/monthly-sale-report/export-excel\" -o monthly-sale.xlsx"
    },
    exampleResponse: { note: "Binary .xlsx stream" },
    dataSource: {
      summary: "Streams `monthly-sale-report` rows into `ExcelJS.stream.xlsx.WorkbookWriter`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_month", role: "Exported monthly sale rows" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Vendor & Sub-Category Wise Sale Value (Local & Import)",
    method: "GET",
    endpoint: "/api/reports/sales/vendor-subcat-sale",
    description: "Returns Local, Import, and Total sale Qty, Sale Value, and Contribution % grouped by Vendor, Department, and Sub Category.",
    queryParams: [
      { name: "startDate", type: "string", required: false, description: "Start date (YYYY-MM-DD)" },
      { name: "endDate", type: "string", required: false, description: "End date (YYYY-MM-DD)" },
      { name: "branches", type: "string", required: false, description: "Comma-separated branch codes" },
      { name: "departments", type: "string", required: false, description: "Comma-separated departments" },
      { name: "categories", type: "string", required: false, description: "Comma-separated categories" },
      { name: "subcategories", type: "string", required: false, description: "Comma-separated subcategories" },
      { name: "sourcing", type: "string", required: false, description: "LOCAL or IMPORT" },
      { name: "page", type: "number", required: false, description: "Page number (default 1)" },
      { name: "limit", type: "number", required: false, description: "Rows per page (default 500, max 2000)" }
    ],
    exampleRequest: {
      url: "/api/reports/sales/vendor-subcat-sale?page=1&limit=500",
      curl: "curl -X GET \"http://localhost:5000/api/reports/sales/vendor-subcat-sale?page=1&limit=500\""
    },
    exampleResponse: { success: true, data: { rows: [], summary: {} } },
    dataSource: {
      summary: "Queries `agg_sale_day` joined with `items` in `reporting_db`, pivoting Local vs Import by supplier_name and sub_category.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_day", role: "Daily sales qty & net sale" },
        { database: "Internal DB (reporting_db)", table: "items", role: "Vendor, department, subcategory & sourcing" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Export Vendor & Sub-Category Wise Sale Excel",
    method: "GET",
    endpoint: "/api/reports/sales/vendor-subcat-sale/export-excel",
    description: "Streams Local & Import Vendor & Sub-Category Wise Sale Value as an Excel (.xlsx) file.",
    queryParams: [
      { name: "startDate", type: "string", required: false, description: "Start date (YYYY-MM-DD)" },
      { name: "endDate", type: "string", required: false, description: "End date (YYYY-MM-DD)" }
    ],
    exampleRequest: {
      url: "/api/reports/sales/vendor-subcat-sale/export-excel",
      curl: "curl -X GET \"http://localhost:5000/api/reports/sales/vendor-subcat-sale/export-excel\" -o vendor-subcat-sale.xlsx"
    },
    exampleResponse: { note: "Binary .xlsx stream" },
    dataSource: {
      summary: "Streams `vendor-subcat-sale` rows into `ExcelJS.stream.xlsx.WorkbookWriter`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "agg_sale_day", role: "Exported vendor & subcat sales" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Export Price Range Item Details Excel",
    method: "GET",
    endpoint: "/api/reports/price-range/item-details/export-excel",
    description: "Streams Price Range Item Details report as an Excel (.xlsx) file.",
    exampleRequest: {
      url: "/api/reports/price-range/item-details/export-excel",
      curl: "curl -X GET \"http://localhost:5000/api/reports/price-range/item-details/export-excel\" -o price-range-items.xlsx"
    },
    exampleResponse: { note: "Binary .xlsx stream" },
    dataSource: {
      summary: "Streams Price Range Item Details via `ExcelJS.stream.xlsx.WorkbookWriter`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "items", role: "Item pricing & attributes" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Export Price Range Subcategory Summary Excel",
    method: "GET",
    endpoint: "/api/reports/price-range/subcategory-summary/export-excel",
    description: "Streams Price Range Subcategory Summary report as an Excel (.xlsx) file.",
    exampleRequest: {
      url: "/api/reports/price-range/subcategory-summary/export-excel",
      curl: "curl -X GET \"http://localhost:5000/api/reports/price-range/subcategory-summary/export-excel\" -o price-range-subcat.xlsx"
    },
    exampleResponse: { note: "Binary .xlsx stream" },
    dataSource: {
      summary: "Streams Price Range Subcategory Summary via `ExcelJS.stream.xlsx.WorkbookWriter`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "items", role: "Subcategory price range metrics" }
      ]
    }
  },
  {
    module: "Reports",
    name: "Export Price Range Department Summary Excel",
    method: "GET",
    endpoint: "/api/reports/price-range/department-summary/export-excel",
    description: "Streams Price Range Department Summary report as an Excel (.xlsx) file.",
    exampleRequest: {
      url: "/api/reports/price-range/department-summary/export-excel",
      curl: "curl -X GET \"http://localhost:5000/api/reports/price-range/department-summary/export-excel\" -o price-range-dept.xlsx"
    },
    exampleResponse: { note: "Binary .xlsx stream" },
    dataSource: {
      summary: "Streams Price Range Department Summary via `ExcelJS.stream.xlsx.WorkbookWriter`.",
      tables: [
        { database: "Internal DB (reporting_db)", table: "items", role: "Department price range metrics" }
      ]
    }
  }
];
