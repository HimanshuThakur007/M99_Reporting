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

export interface ApiCatalogEntry {
  id?: number;
  module: string;
  name: string;
  method: "GET" | "POST" | "DELETE" | "PUT";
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
  }
];
