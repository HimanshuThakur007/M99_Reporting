import prisma, { ensureDatabaseExists } from "./prisma";
import {
  ensureMonthlyStockSalesTableExists,
  ensureMonthlySaleSummariesTableExists,
} from "../modules/stock/services/monthly-sale/db-init";
import { syncApiCatalogToDb } from "../modules/api-catalog/services/api-catalog.service";
import { ensureSyncCheckpointsTable } from "../modules/sync/services/sync-checkpoint.service";

export async function ensureAllTablesExist() {
  console.log("🔍 Checking database & tables and creating any missing ones in MSSQL...");

  try {
    await ensureDatabaseExists();

    // 0. Roles table (Dynamic RBAC)
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'roles')
      BEGIN
        CREATE TABLE roles (
          id INT IDENTITY(1,1) PRIMARY KEY,
          code NVARCHAR(100) NOT NULL,
          label NVARCHAR(255) NOT NULL,
          description NVARCHAR(MAX) NULL,
          permissions NVARCHAR(MAX) NOT NULL,
          badge_tone NVARCHAR(50) NOT NULL DEFAULT 'teal',
          is_system BIT NOT NULL DEFAULT 0,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_roles_code ON roles (code);
      END
    `);

    // 0b. Persistent revoked JWT tokens & shared auth rate limits
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'revoked_tokens')
      BEGIN
        CREATE TABLE revoked_tokens (
          token_hash NVARCHAR(64) PRIMARY KEY,
          expires_at DATETIME2 NOT NULL
        );
        CREATE INDEX idx_revoked_tokens_expires_at ON revoked_tokens (expires_at);
      END

      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'rate_limit_buckets')
      BEGIN
        CREATE TABLE rate_limit_buckets (
          bucket_key NVARCHAR(255) PRIMARY KEY,
          hit_count INT NOT NULL,
          reset_at_ms BIGINT NOT NULL
        );
      END
    `);

    const roleCount = await prisma.role.count();
    if (roleCount === 0) {
      await prisma.role.createMany({
        data: [
          {
            code: "ADMIN",
            label: "Administrator",
            description: "Full system access including user management, data sync, and all reports.",
            permissions: JSON.stringify([
              "*",
              "dashboard:view",
              "reports:inventory",
              "reports:margin",
              "reports:sales",
              "reports:price_range",
              "reports:targets",
              "operations:ingestion",
              "operations:sync",
              "operations:api_catalog",
              "settings:view",
              "users:manage",
            ]),
            badgeTone: "rose",
            isSystem: true,
          },
          {
            code: "MANAGER",
            label: "Regional Manager",
            description: "Executive & regional oversight across all inventory, margin, sales, and target reports.",
            permissions: JSON.stringify([
              "/dashboard",
              "/stock/branch-master",
              "/stock/scheme-report",
              "/stock-sales/monthly-dcsi-ason",
              "/stock-sales/day-wise-stock-sale",
              "/stock-sales/day-wise-opening-stock-sale",
              "/margin/item-comparison",
              "/margin/daily-margin",
              "/margin/monthly-vendor-margin",
              "/target-achievement/store-targets",
              "/target-achievement/department",
              "/settings",
            ]),
            badgeTone: "teal",
            isSystem: true,
          },
          {
            code: "ANALYST",
            label: "Business Analyst",
            description: "Analytical access to all reporting modules and API documentation.",
            permissions: JSON.stringify([
              "/dashboard",
              "/masters/branch-master",
              "/stock-sales/monthly-dcsi-ason",
              "/margin/item-comparison",
              "/price-range/item-details",
              "/price-range/subcategory-summary",
              "/price-range/department-summary",
              "/margin/daily-margin",
              "/margin/monthly-vendor-margin",
              "/margin/dept-monthly-growth",
              "/margin/dept-yearly-growth",
              "/api-docs",
              "/settings",
            ]),
            badgeTone: "indigo",
            isSystem: true,
          },
          {
            code: "STORE_USER",
            label: "Store Operator",
            description: "Branch-level access to store stock, daily sales, schemes, and store targets.",
            permissions: JSON.stringify([
              "/dashboard",
              "/stock/branch-closing-stock",
              "/stock-sales/day-wise-stock-sale",
              "/schemes/campaign-report",
              "/target-achievement/store-targets",
              "/settings",
            ]),
            badgeTone: "emerald",
            isSystem: true,
          },
        ],
      });
      console.log("🛡️ Seeded dynamic RBAC roles into roles table");
    }

    // 1. Users table
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'users')
      BEGIN
        CREATE TABLE users (
          id INT IDENTITY(1,1) PRIMARY KEY,
          name NVARCHAR(1000) NOT NULL,
          email NVARCHAR(450) NOT NULL,
          password NVARCHAR(1000) NOT NULL,
          role NVARCHAR(100) NOT NULL DEFAULT 'STORE_USER',
          is_active BIT NOT NULL DEFAULT 1,
          branch_code INT NULL,
          department NVARCHAR(255) NULL,
          last_login_at DATETIME2 NULL,
          createdAt DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updatedAt DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_users_email ON users (email);
      END
      ELSE
      BEGIN
        IF COL_LENGTH('users', 'role') IS NULL
          ALTER TABLE users ADD role NVARCHAR(100) NOT NULL DEFAULT 'STORE_USER';
        IF COL_LENGTH('users', 'is_active') IS NULL
          ALTER TABLE users ADD is_active BIT NOT NULL DEFAULT 1;
        IF COL_LENGTH('users', 'branch_code') IS NULL
          ALTER TABLE users ADD branch_code INT NULL;
        IF COL_LENGTH('users', 'department') IS NULL
          ALTER TABLE users ADD department NVARCHAR(255) NULL;
        IF COL_LENGTH('users', 'last_login_at') IS NULL
          ALTER TABLE users ADD last_login_at DATETIME2 NULL;
      END
    `);

    // Seed default role-based users if users table is empty
    const userCount = await prisma.user.count();
    if (userCount === 0) {
      const defaultPass = "Admin@123";
      await prisma.user.createMany({
        data: [
          {
            name: "System Administrator",
            email: "admin@m99.com",
            password: defaultPass,
            role: "ADMIN",
            isActive: true,
            department: "IT & Operations",
          },
          {
            name: "Regional Manager",
            email: "manager@m99.com",
            password: defaultPass,
            role: "MANAGER",
            isActive: true,
            department: "Retail Operations",
          },
          {
            name: "Business Analyst",
            email: "analyst@m99.com",
            password: defaultPass,
            role: "ANALYST",
            isActive: true,
            department: "Merchandising & BI",
          },
          {
            name: "Store Operator",
            email: "store@m99.com",
            password: defaultPass,
            role: "STORE_USER",
            isActive: true,
            branchCode: 101,
            department: "Store Front",
          },
        ],
      });
      console.log("👤 Seeded default role-based users (admin/manager/analyst/store @m99.com)");
    } else {
      // Convert any legacy bcrypt-hashed seeded passwords to normal text
      await prisma.user.updateMany({
        where: {
          password: { startsWith: "$2" },
          email: { in: ["admin@m99.com", "manager@m99.com", "analyst@m99.com", "store@m99.com"] },
        },
        data: { password: "Admin@123" },
      });
    }

    // 2. Branch Master table
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'branch_master')
      BEGIN
        CREATE TABLE branch_master (
          id INT PRIMARY KEY,
          state NVARCHAR(1000),
          gst_state_code NVARCHAR(1000),
          store_grade NVARCHAR(1000),
          branch_code INT NOT NULL,
          branch_name NVARCHAR(1000),
          branch_phone_number NVARCHAR(1000),
          accnt_name NVARCHAR(1000),
          accnt_user_code NVARCHAR(1000),
          wh_store_code NVARCHAR(1000),
          short_name NVARCHAR(1000),
          tax_region NVARCHAR(1000),
          gst_number NVARCHAR(1000),
          gst_date NVARCHAR(1000),
          city NVARCHAR(1000),
          pin_code INT,
          address NVARCHAR(MAX),
          opn_date NVARCHAR(1000),
          cls_date NVARCHAR(1000),
          grade INT,
          user_status NVARCHAR(1000),
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_branch_master_branch_code ON branch_master (branch_code);
      END
    `);

    // 3. Items table
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'items')
      BEGIN
        CREATE TABLE items (
          id INT PRIMARY KEY,
          item_code_prefix NVARCHAR(1000),
          item_code NVARCHAR(450) NOT NULL,
          item_name NVARCHAR(MAX),
          old_bar_code NVARCHAR(1000),
          item_desc NVARCHAR(MAX),
          signage_desc NVARCHAR(MAX),
          print_desc NVARCHAR(MAX),
          size NVARCHAR(1000),
          packing NVARCHAR(1000),
          inner_packing NVARCHAR(1000),
          carton_packing NVARCHAR(1000),
          shade_name NVARCHAR(1000),
          shade_code NVARCHAR(1000),
          supplier_name NVARCHAR(MAX),
          supplier_code NVARCHAR(1000),
          department NVARCHAR(450),
          category NVARCHAR(450),
          sub_category NVARCHAR(450),
          material NVARCHAR(1000),
          brand NVARCHAR(1000),
          sub_class NVARCHAR(1000),
          price_range NVARCHAR(1000),
          gst_category NVARCHAR(1000),
          tax_rate FLOAT,
          power_price NVARCHAR(1000),
          active_inactive NVARCHAR(1000),
          launch_month NVARCHAR(1000),
          basic_rate FLOAT,
          purchase_rate FLOAT,
          sale_rate FLOAT,
          mrp FLOAT,
          exp_imp_sur NVARCHAR(1000),
          item_type NVARCHAR(1000),
          hsn_code NVARCHAR(1000),
          cbm FLOAT,
          store_format NVARCHAR(1000),
          file_name NVARCHAR(1000),
          newfile_name NVARCHAR(1000),
          created_on NVARCHAR(1000),
          status NVARCHAR(1000),
          status_1 INT,
          promo_type NVARCHAR(1000),
          wms_dept NVARCHAR(1000),
          buy_permission INT,
          location_permission INT,
          updated_on NVARCHAR(1000),
          updated_by INT,
          del_time_by_vendor INT,
          grn_make_time INT,
          wh_stock_days INT,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_items_item_code ON items (item_code);
        CREATE INDEX idx_items_department ON items (department);
        CREATE INDEX idx_items_category ON items (category);
        CREATE INDEX idx_items_sub_category ON items (sub_category);
      END
    `);

    // 4. Sync Logs table
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'sync_logs')
      BEGIN
        CREATE TABLE sync_logs (
          id INT IDENTITY(1,1) PRIMARY KEY,
          sync_type NVARCHAR(1000) NOT NULL,
          message NVARCHAR(MAX) NOT NULL,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      END
    `);

    // 5. Stock Reports table
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'stock_reports')
      BEGIN
        CREATE TABLE stock_reports (
          id INT IDENTITY(1,1) PRIMARY KEY,
          status_date DATETIME2,
          location_id INT,
          sku_id NVARCHAR(450),
          opening_stock INT,
          opening_stock_value FLOAT,
          sale_qty INT,
          sale_value FLOAT,
          git INT,
          do INT,
          sti INT,
          sale_rate FLOAT,
          group_code11 NVARCHAR(1000),
          site_qtys INT,
          do_transit_qtys INT,
          git_transit_qtys INT,
          sale_qty_7days INT,
          sale_val_7days FLOAT,
          sale_qty_mtd INT,
          sale_val_mtd FLOAT,
          sale_qty_pd INT,
          sale_val_pd FLOAT,
          pending_po_qty INT,
          bal_non_bin_stock INT,
          bal_bin_stock INT,
          last_received_date DATETIME2,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX idx_sr_sku_id ON stock_reports (sku_id);
        CREATE INDEX idx_sr_location_id ON stock_reports (location_id);
        CREATE INDEX idx_sr_status_date ON stock_reports (status_date);
        CREATE INDEX idx_sr_loc_date ON stock_reports (location_id, status_date);
        CREATE INDEX idx_sr_loc_sku ON stock_reports (location_id, sku_id);
        CREATE INDEX idx_sr_sku_loc ON stock_reports (sku_id, location_id);
      END
    `);

    // 6. Column Visibility table
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'column_visibility')
      BEGIN
        CREATE TABLE column_visibility (
          id INT IDENTITY(1,1) PRIMARY KEY,
          [key] NVARCHAR(450) NOT NULL,
          hidden_columns NVARCHAR(MAX) NOT NULL,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_col_vis_key ON column_visibility ([key]);
      END
    `);

    // 7. Target Configs table
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'target_configs')
      BEGIN
        CREATE TABLE target_configs (
          id INT IDENTITY(1,1) PRIMARY KEY,
          month_year NVARCHAR(450) NOT NULL,
          date DATETIME2 NOT NULL,
          total_target FLOAT NOT NULL,
          total_days INT NOT NULL,
          no_of_days_gone INT NOT NULL,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_tc_month_year ON target_configs (month_year);
      END
    `);

    // 8. Department Targets table
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'department_targets')
      BEGIN
        CREATE TABLE department_targets (
          id INT IDENTITY(1,1) PRIMARY KEY,
          target_config_id INT NOT NULL,
          department NVARCHAR(450) NOT NULL,
          contribution_percent FLOAT NOT NULL,
          ttl_qty INT,
          ttl_value FLOAT,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT FK_dept_targets_tc FOREIGN KEY (target_config_id) REFERENCES target_configs(id) ON DELETE CASCADE
        );
        CREATE UNIQUE INDEX idx_dt_tc_dept ON department_targets (target_config_id, department);
      END
    `);

    // 9. Day Wise Store Sales table
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'day_wise_store_sales')
      BEGIN
        CREATE TABLE day_wise_store_sales (
          id INT IDENTITY(1,1) PRIMARY KEY,
          month_year NVARCHAR(450) NOT NULL,
          sr_no INT NOT NULL,
          store_name NVARCHAR(450) NOT NULL,
          region NVARCHAR(1000) NOT NULL,
          prev_year_sale FLOAT NOT NULL,
          target FLOAT NOT NULL,
          total_sale FLOAT NOT NULL,
          achieve_percent FLOAT NOT NULL,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_dwss_month_store ON day_wise_store_sales (month_year, store_name);
      END
    `);

    // 10. Day Wise Store Sale Days table
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'day_wise_store_sale_days')
      BEGIN
        CREATE TABLE day_wise_store_sale_days (
          id INT IDENTITY(1,1) PRIMARY KEY,
          store_sale_id INT NOT NULL,
          date DATETIME2 NOT NULL,
          day_name NVARCHAR(1000) NOT NULL,
          sale_value FLOAT NOT NULL,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT FK_dwsd_store_sale FOREIGN KEY (store_sale_id) REFERENCES day_wise_store_sales(id) ON DELETE CASCADE
        );
        CREATE UNIQUE INDEX idx_dwsd_store_date ON day_wise_store_sale_days (store_sale_id, date);
      END
    `);

    // 11 & 12. Monthly Stock Sales and Summaries
    await ensureMonthlyStockSalesTableExists();
    await ensureMonthlySaleSummariesTableExists();

    // 13. Store Targets table
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'store_targets')
      BEGIN
        CREATE TABLE store_targets (
          id INT IDENTITY(1,1) PRIMARY KEY,
          month_year NVARCHAR(100) NOT NULL,
          period_name NVARCHAR(255),
          target_days INT,
          sr_no INT,
          branch_code INT NOT NULL,
          store_name NVARCHAR(500) NOT NULL,
          region NVARCHAR(255),
          target FLOAT NOT NULL,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_store_targets_month_branch ON store_targets (month_year, branch_code);
        CREATE INDEX idx_store_targets_month ON store_targets (month_year);
        CREATE INDEX idx_store_targets_branch ON store_targets (branch_code);
      END
    `);

    // 14. Store Achievements table (Optimized: minimal columns, unique per [month_year, branch_code])
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'store_achievements')
      BEGIN
        CREATE TABLE store_achievements (
          id INT IDENTITY(1,1) PRIMARY KEY,
          month_year NVARCHAR(100) NOT NULL,
          branch_code INT NOT NULL,
          net_amount FLOAT NOT NULL DEFAULT 0,
          start_date NVARCHAR(50),
          end_date NVARCHAR(50),
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_store_ach_unique ON store_achievements (month_year, branch_code);
        CREATE INDEX idx_store_ach_month ON store_achievements (month_year);
        CREATE INDEX idx_store_ach_branch ON store_achievements (branch_code);
      END
      ELSE
      BEGIN
        -- Ensure required minimal columns exist
        IF COL_LENGTH('store_achievements', 'net_amount') IS NULL
          ALTER TABLE store_achievements ADD net_amount FLOAT NOT NULL DEFAULT 0;
        IF COL_LENGTH('store_achievements', 'start_date') IS NULL
          ALTER TABLE store_achievements ADD start_date NVARCHAR(50);
        IF COL_LENGTH('store_achievements', 'end_date') IS NULL
          ALTER TABLE store_achievements ADD end_date NVARCHAR(50);

        -- Drop any default constraints before dropping legacy columns
        DECLARE @dropSql NVARCHAR(MAX) = N'';
        SELECT @dropSql += N'ALTER TABLE store_achievements DROP CONSTRAINT ' + QUOTENAME(dc.name) + N';'
        FROM sys.default_constraints dc
        JOIN sys.columns c ON dc.parent_object_id = c.object_id AND dc.parent_column_id = c.column_id
        WHERE dc.parent_object_id = OBJECT_ID(N'store_achievements')
          AND c.name IN (N'gross_amount', N'total_qty', N'total_bills', N'branch_name', N'as_of_date', N'cgst_amount', N'sgst_amount', N'igst_amount', N'achievement', N'sale_amt', N'return_amt', N'period_name');

        IF LEN(@dropSql) > 0
          EXEC sp_executesql @dropSql;

        -- Remove unnecessary columns to eliminate database bloat
        IF COL_LENGTH('store_achievements', 'gross_amount') IS NOT NULL ALTER TABLE store_achievements DROP COLUMN gross_amount;
        IF COL_LENGTH('store_achievements', 'total_qty') IS NOT NULL ALTER TABLE store_achievements DROP COLUMN total_qty;
        IF COL_LENGTH('store_achievements', 'total_bills') IS NOT NULL ALTER TABLE store_achievements DROP COLUMN total_bills;
        IF COL_LENGTH('store_achievements', 'branch_name') IS NOT NULL ALTER TABLE store_achievements DROP COLUMN branch_name;
        IF COL_LENGTH('store_achievements', 'as_of_date') IS NOT NULL ALTER TABLE store_achievements DROP COLUMN as_of_date;
        IF COL_LENGTH('store_achievements', 'cgst_amount') IS NOT NULL ALTER TABLE store_achievements DROP COLUMN cgst_amount;
        IF COL_LENGTH('store_achievements', 'sgst_amount') IS NOT NULL ALTER TABLE store_achievements DROP COLUMN sgst_amount;
        IF COL_LENGTH('store_achievements', 'igst_amount') IS NOT NULL ALTER TABLE store_achievements DROP COLUMN igst_amount;
        IF COL_LENGTH('store_achievements', 'achievement') IS NOT NULL ALTER TABLE store_achievements DROP COLUMN achievement;
        IF COL_LENGTH('store_achievements', 'sale_amt') IS NOT NULL ALTER TABLE store_achievements DROP COLUMN sale_amt;
        IF COL_LENGTH('store_achievements', 'return_amt') IS NOT NULL ALTER TABLE store_achievements DROP COLUMN return_amt;
        IF COL_LENGTH('store_achievements', 'period_name') IS NOT NULL ALTER TABLE store_achievements DROP COLUMN period_name;

        -- Deduplicate historical duplicate rows if any exist for (month_year, branch_code)
        WITH CTE_Dups AS (
          SELECT id, ROW_NUMBER() OVER (PARTITION BY month_year, branch_code ORDER BY id DESC) AS rn
          FROM store_achievements
        )
        DELETE FROM store_achievements WHERE id IN (SELECT id FROM CTE_Dups WHERE rn > 1);

        -- Drop old 3-column index if present
        IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_store_ach_month_branch_end' AND object_id = OBJECT_ID('store_achievements'))
          DROP INDEX idx_store_ach_month_branch_end ON store_achievements;
        IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_store_ach_end_date' AND object_id = OBJECT_ID('store_achievements'))
          DROP INDEX idx_store_ach_end_date ON store_achievements;

        -- Ensure unique index is on (month_year, branch_code)
        IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_store_ach_unique' AND object_id = OBJECT_ID('store_achievements'))
          DROP INDEX idx_store_ach_unique ON store_achievements;

        CREATE UNIQUE INDEX idx_store_ach_unique ON store_achievements (month_year, branch_code);
      END
    `);

    // 14. AGG_SALE_MONTH table
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'agg_sale_month')
      BEGIN
        CREATE TABLE agg_sale_month (
          id INT IDENTITY(1,1) PRIMARY KEY,
          fin_year INT NOT NULL,
          fin_month_no INT NOT NULL,
          fin_year_month INT NOT NULL,
          store_code INT NOT NULL,
          item_code NVARCHAR(100) NOT NULL,
          sale_qty FLOAT NOT NULL DEFAULT 0,
          gross_sale_value FLOAT NOT NULL DEFAULT 0,
          discount_value FLOAT NOT NULL DEFAULT 0,
          coupon_value FLOAT NOT NULL DEFAULT 0,
          net_sale_value FLOAT NOT NULL DEFAULT 0,
          gst_value FLOAT NOT NULL DEFAULT 0,
          cogs_value FLOAT NOT NULL DEFAULT 0,
          net_sale_incl_coupon FLOAT NOT NULL DEFAULT 0,
          margin_value_incl_coupon FLOAT NOT NULL DEFAULT 0,
          margin_pct_incl_coupon FLOAT NULL,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_agg_sale_month_unique ON agg_sale_month (fin_year_month, store_code, item_code);
        CREATE INDEX idx_agg_sale_month_covering ON agg_sale_month (fin_year, fin_month_no, store_code, item_code)
        INCLUDE (fin_year_month, sale_qty, gross_sale_value, discount_value, coupon_value, net_sale_value, gst_value, cogs_value, net_sale_incl_coupon, margin_value_incl_coupon, margin_pct_incl_coupon);
        CREATE INDEX idx_agg_sale_month_store_fym ON agg_sale_month (store_code, fin_year_month);
        CREATE INDEX idx_agg_sale_month_item ON agg_sale_month (item_code);
        CREATE INDEX idx_agg_sale_month_fy_fm ON agg_sale_month (fin_year, fin_month_no);
      END
    `);

    // 15. AGG_SALE_DAY table
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'agg_sale_day')
      BEGIN
        CREATE TABLE agg_sale_day (
          id INT IDENTITY(1,1) PRIMARY KEY,
          sale_date DATE NOT NULL,
          day_no INT NOT NULL,
          week_no INT NOT NULL,
          fin_month_no INT NOT NULL,
          fin_year INT NOT NULL,
          fin_year_month INT NOT NULL,
          store_code INT NOT NULL,
          item_code NVARCHAR(100) NOT NULL,
          sale_qty FLOAT NOT NULL DEFAULT 0,
          gross_sale_value FLOAT NOT NULL DEFAULT 0,
          discount_value FLOAT NOT NULL DEFAULT 0,
          coupon_value FLOAT NOT NULL DEFAULT 0,
          net_sale_value FLOAT NOT NULL DEFAULT 0,
          gst_value FLOAT NOT NULL DEFAULT 0,
          cogs_value FLOAT NOT NULL DEFAULT 0,
          net_sale_incl_coupon FLOAT NOT NULL DEFAULT 0,
          margin_value_incl_coupon FLOAT NOT NULL DEFAULT 0,
          margin_pct_incl_coupon FLOAT NULL,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_agg_sale_day_unique ON agg_sale_day (sale_date, store_code, item_code);
        CREATE INDEX idx_agg_sale_day_covering ON agg_sale_day (sale_date, store_code, item_code)
        INCLUDE (day_no, week_no, fin_month_no, fin_year, fin_year_month, sale_qty, gross_sale_value, discount_value, coupon_value, net_sale_value, gst_value, cogs_value, net_sale_incl_coupon, margin_value_incl_coupon, margin_pct_incl_coupon);
        CREATE INDEX idx_agg_sale_day_store_date ON agg_sale_day (store_code, sale_date);
        CREATE INDEX idx_agg_sale_day_item ON agg_sale_day (item_code);
        CREATE INDEX idx_agg_sale_day_fym ON agg_sale_day (fin_year_month);
        CREATE INDEX idx_agg_sale_day_fy_fm ON agg_sale_day (fin_year, fin_month_no);
      END
    `);

    // 16. API Catalog table (stores all API definitions, parameters, payloads, and examples)
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'api_catalog')
      BEGIN
        CREATE TABLE api_catalog (
          id INT IDENTITY(1,1) PRIMARY KEY,
          module NVARCHAR(255) NOT NULL,
          name NVARCHAR(255) NOT NULL,
          method NVARCHAR(20) NOT NULL,
          endpoint NVARCHAR(500) NOT NULL,
          description NVARCHAR(MAX),
          query_params NVARCHAR(MAX),
          request_payload NVARCHAR(MAX),
          example_request NVARCHAR(MAX),
          example_response NVARCHAR(MAX),
          headers NVARCHAR(MAX),
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX idx_api_catalog_module ON api_catalog(module);
        CREATE INDEX idx_api_catalog_method ON api_catalog(method);
      END
    `);

    // 17. Closing Stock table (Branch + Item + Godown closing stock)
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'closing_stock')
      BEGIN
        CREATE TABLE closing_stock (
          id INT IDENTITY(1,1) PRIMARY KEY,
          report_date DATE NOT NULL,
          branch_code INT NOT NULL,
          item_det_code INT NOT NULL,
          user_code NVARCHAR(100) NOT NULL,
          godown_code INT NOT NULL,
          godown_name NVARCHAR(255) NULL,
          item_sp FLOAT NULL,
          item_bcp FLOAT NULL,
          cs_qty FLOAT NOT NULL DEFAULT 0,
          cs_val_bcp FLOAT NOT NULL DEFAULT 0,
          cs_val_sp FLOAT NOT NULL DEFAULT 0,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_closing_stock_unique ON closing_stock (report_date, branch_code, item_det_code, godown_code);
        CREATE INDEX idx_closing_stock_covering ON closing_stock (report_date, branch_code, user_code)
        INCLUDE (item_det_code, godown_code, godown_name, item_sp, item_bcp, cs_qty, cs_val_bcp, cs_val_sp);
        CREATE INDEX idx_closing_stock_branch_date ON closing_stock (branch_code, report_date);
        CREATE INDEX idx_closing_stock_user_code ON closing_stock (user_code);
        CREATE INDEX idx_closing_stock_item_det ON closing_stock (item_det_code);
        CREATE INDEX idx_closing_stock_godown ON closing_stock (godown_code);
      END
    `);

    // Ensure daily_warehouse_inventory table exists
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'daily_warehouse_inventory')
      BEGIN
        CREATE TABLE daily_warehouse_inventory (
          id BIGINT IDENTITY(1,1) PRIMARY KEY,
          closing_date DATE NOT NULL,
          branch_code INT NOT NULL,
          godown_code INT NOT NULL DEFAULT 0,
          item_det_code INT NOT NULL DEFAULT 0,
          item_code NVARCHAR(100) NULL,
          lot_count INT NOT NULL DEFAULT 0,
          lots_not_in_lot_mst INT NOT NULL DEFAULT 0,

          wh_closing_stk_qty FLOAT NOT NULL DEFAULT 0,
          non_bin_reserve_qty FLOAT NOT NULL DEFAULT 0,
          non_bin_assigned_qty FLOAT NOT NULL DEFAULT 0,
          bin_stock FLOAT NOT NULL DEFAULT 0,
          balance_non_bin_stock FLOAT NOT NULL DEFAULT 0,
          bin_reserve_qty FLOAT NOT NULL DEFAULT 0,
          bin_assigned_qty FLOAT NOT NULL DEFAULT 0,
          balance_bin_stock FLOAT NOT NULL DEFAULT 0,

          wh_closing_stk_val_bcp FLOAT NOT NULL DEFAULT 0,
          non_bin_reserve_val_bcp FLOAT NOT NULL DEFAULT 0,
          non_bin_assigned_val_bcp FLOAT NOT NULL DEFAULT 0,
          bin_stock_val_bcp FLOAT NOT NULL DEFAULT 0,
          balance_non_bin_val_bcp FLOAT NOT NULL DEFAULT 0,
          bin_reserve_val_bcp FLOAT NOT NULL DEFAULT 0,
          bin_assigned_val_bcp FLOAT NOT NULL DEFAULT 0,
          balance_bin_val_bcp FLOAT NOT NULL DEFAULT 0,

          wh_closing_stk_val_cp FLOAT NOT NULL DEFAULT 0,
          non_bin_reserve_val_cp FLOAT NOT NULL DEFAULT 0,
          non_bin_assigned_val_cp FLOAT NOT NULL DEFAULT 0,
          bin_stock_val_cp FLOAT NOT NULL DEFAULT 0,
          balance_non_bin_val_cp FLOAT NOT NULL DEFAULT 0,
          bin_reserve_val_cp FLOAT NOT NULL DEFAULT 0,
          bin_assigned_val_cp FLOAT NOT NULL DEFAULT 0,
          balance_bin_val_cp FLOAT NOT NULL DEFAULT 0,

          wh_closing_stk_val_sp FLOAT NOT NULL DEFAULT 0,
          non_bin_reserve_val_sp FLOAT NOT NULL DEFAULT 0,
          non_bin_assigned_val_sp FLOAT NOT NULL DEFAULT 0,
          bin_stock_val_sp FLOAT NOT NULL DEFAULT 0,
          balance_non_bin_val_sp FLOAT NOT NULL DEFAULT 0,
          bin_reserve_val_sp FLOAT NOT NULL DEFAULT 0,
          bin_assigned_val_sp FLOAT NOT NULL DEFAULT 0,
          balance_bin_val_sp FLOAT NOT NULL DEFAULT 0,

          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_wh_inv_unique ON daily_warehouse_inventory (closing_date, branch_code, godown_code, item_det_code, item_code);
        CREATE INDEX idx_wh_inv_date_branch ON daily_warehouse_inventory (closing_date, branch_code);
        CREATE INDEX idx_wh_inv_item ON daily_warehouse_inventory (item_code);
        CREATE INDEX idx_wh_inv_item_det ON daily_warehouse_inventory (item_det_code);
        CREATE INDEX idx_wh_inv_covering ON daily_warehouse_inventory (closing_date, branch_code, item_code)
        INCLUDE (wh_closing_stk_qty, bin_stock, balance_bin_stock, wh_closing_stk_val_bcp, wh_closing_stk_val_sp)
        WITH (DATA_COMPRESSION = PAGE);
      END
    `);

    // Ensure ultra-fast covering indexes exist on existing tables
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_closing_stock_covering' AND object_id = OBJECT_ID('closing_stock'))
      BEGIN
        CREATE INDEX idx_closing_stock_covering 
        ON closing_stock (report_date, branch_code, user_code)
        INCLUDE (item_det_code, godown_code, godown_name, item_sp, item_bcp, cs_qty, cs_val_bcp, cs_val_sp);
      END
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_closing_stock_store_item_date' AND object_id = OBJECT_ID('closing_stock'))
      BEGIN
        CREATE NONCLUSTERED INDEX idx_closing_stock_store_item_date 
        ON closing_stock (branch_code, user_code, report_date)
        INCLUDE (cs_qty)
        WITH (DATA_COMPRESSION = PAGE);
      END
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_agg_sale_month_covering' AND object_id = OBJECT_ID('agg_sale_month'))
      BEGIN
        CREATE INDEX idx_agg_sale_month_covering 
        ON agg_sale_month (fin_year, fin_month_no, store_code, item_code)
        INCLUDE (fin_year_month, sale_qty, gross_sale_value, discount_value, coupon_value, net_sale_value, gst_value, cogs_value, net_sale_incl_coupon, margin_value_incl_coupon, margin_pct_incl_coupon);
      END
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_agg_sale_day_covering' AND object_id = OBJECT_ID('agg_sale_day'))
      BEGIN
        CREATE INDEX idx_agg_sale_day_covering 
        ON agg_sale_day (sale_date, store_code, item_code)
        INCLUDE (day_no, week_no, fin_month_no, fin_year, fin_year_month, sale_qty, gross_sale_value, discount_value, coupon_value, net_sale_value, gst_value, cogs_value, net_sale_incl_coupon, margin_value_incl_coupon, margin_pct_incl_coupon);
      END
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_items_item_code_sourcing' AND object_id = OBJECT_ID('items'))
      BEGIN
        CREATE INDEX idx_items_item_code_sourcing
        ON items (item_code)
        INCLUDE (exp_imp_sur, department, category, sub_category);
      END
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_agg_sale_day_fast_margin' AND object_id = OBJECT_ID('agg_sale_day'))
      BEGIN
        CREATE INDEX idx_agg_sale_day_fast_margin
        ON agg_sale_day (sale_date, store_code, item_code)
        INCLUDE (fin_year, fin_month_no, net_sale_incl_coupon, margin_value_incl_coupon, cogs_value);
      END
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_agg_sale_day_item_date' AND object_id = OBJECT_ID('agg_sale_day'))
      BEGIN
        CREATE INDEX idx_agg_sale_day_item_date
        ON agg_sale_day (item_code, sale_date)
        INCLUDE (store_code, fin_month_no, net_sale_incl_coupon, margin_value_incl_coupon, cogs_value);
      END
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'agg_sale_day_dept_summary')
      BEGIN
        CREATE TABLE agg_sale_day_dept_summary (
          sale_date DATE NOT NULL,
          store_code INT NOT NULL,
          department NVARCHAR(150) NOT NULL,
          category NVARCHAR(150) NOT NULL,
          sub_category NVARCHAR(150) NOT NULL,
          sourcing VARCHAR(10) NOT NULL,
          net_sale_incl_coupon FLOAT NOT NULL DEFAULT 0,
          margin_value_incl_coupon FLOAT NOT NULL DEFAULT 0,
          outlier_safe BIT NOT NULL DEFAULT 1
        );
        CREATE CLUSTERED INDEX idx_asdds_date_sourcing ON agg_sale_day_dept_summary (sale_date, sourcing, store_code);
        CREATE INDEX idx_asdds_dept_cat_sub ON agg_sale_day_dept_summary (department, category, sub_category, sale_date)
        INCLUDE (store_code, sourcing, net_sale_incl_coupon, margin_value_incl_coupon, outlier_safe);
      END
    `).catch(() => {});

    // Ensure scheme_master table exists
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'scheme_master')
      BEGIN
        CREATE TABLE scheme_master (
          id INT IDENTITY(1,1) PRIMARY KEY,
          schm_type NVARCHAR(50) NULL,
          schm_camp_nm NVARCHAR(255) NULL,
          schm_camp_grp NVARCHAR(255) NULL,
          group_name NVARCHAR(255) NULL,
          itm_code NVARCHAR(100) NOT NULL,
          start_date NVARCHAR(20) NULL,
          start_day NVARCHAR(20) NULL,
          end_date NVARCHAR(20) NULL,
          end_day NVARCHAR(20) NULL,
          offer_type INT NULL,
          branch_code INT NULL,
          reg_status NVARCHAR(50) NULL,
          created_on NVARCHAR(50) NULL,
          updated_on NVARCHAR(50) NULL,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX idx_scheme_master_itm_code ON scheme_master (itm_code);
        CREATE INDEX idx_scheme_master_branch_code ON scheme_master (branch_code);
        CREATE INDEX idx_scheme_master_schm_type ON scheme_master (schm_type);
        CREATE INDEX idx_scheme_master_reg_status ON scheme_master (reg_status);
      END
    `);

    // Ensure monthly_closing_stock table exists
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'monthly_closing_stock')
      BEGIN
        CREATE TABLE monthly_closing_stock (
          id INT IDENTITY(1,1) PRIMARY KEY,
          month_year NVARCHAR(10) NOT NULL,
          report_date DATE NOT NULL,
          branch_code INT NOT NULL,
          item_det_code INT NOT NULL,
          user_code NVARCHAR(100) NOT NULL,
          godown_code INT NOT NULL,
          godown_name NVARCHAR(255) NULL,
          item_sp FLOAT NULL,
          item_bcp FLOAT NULL,
          cs_qty FLOAT NOT NULL DEFAULT 0,
          cs_val_bcp FLOAT NOT NULL DEFAULT 0,
          cs_val_sp FLOAT NOT NULL DEFAULT 0,
          created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX idx_monthly_cs_unique ON monthly_closing_stock (month_year, branch_code, item_det_code, godown_code);
        CREATE INDEX idx_monthly_cs_month_branch ON monthly_closing_stock (month_year, branch_code);
        CREATE INDEX idx_monthly_cs_report_date ON monthly_closing_stock (report_date);
        CREATE INDEX idx_monthly_cs_user_code ON monthly_closing_stock (user_code);
        CREATE INDEX idx_monthly_cs_item_det ON monthly_closing_stock (item_det_code);
      END
    `);

    // Ensure oracle_item_master table exists
    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'oracle_item_master')
      BEGIN
        CREATE TABLE oracle_item_master (
          id INT PRIMARY KEY,
          itm_item_number NVARCHAR(255) NULL,
          item_code_prefix NVARCHAR(1000) NULL,
          effi_old_barcode NVARCHAR(255) NULL,
          item_name NVARCHAR(MAX) NULL,
          tpi_tp_item_desc NVARCHAR(MAX) NULL,
          signage_description NVARCHAR(MAX) NULL,
          effi_print_description NVARCHAR(MAX) NULL,
          effi_item_size NVARCHAR(1000) NULL,
          effi_inner_pack NVARCHAR(1000) NULL,
          effi_master_pack NVARCHAR(1000) NULL,
          effi_item_name_with_shade NVARCHAR(MAX) NULL,
          supp_trading_partner_name NVARCHAR(500) NULL,
          registry_id INT NULL,
          cat_department NVARCHAR(255) NULL,
          cat_category NVARCHAR(255) NULL,
          cat_sub_category NVARCHAR(255) NULL,
          effi_material NVARCHAR(1000) NULL,
          effi_brand NVARCHAR(255) NULL,
          brand_status NVARCHAR(1000) NULL,
          effi_sub_class NVARCHAR(1000) NULL,
          effi_price_range_new NVARCHAR(1000) NULL,
          gst_category NVARCHAR(1000) NULL,
          effi_power_price NVARCHAR(1000) NULL,
          itm_inventory_item_status_code NVARCHAR(255) NULL,
          effi_launch_date NVARCHAR(1000) NULL,
          effi_basic_rate NVARCHAR(1000) NULL,
          effi_pur_rate NVARCHAR(1000) NULL,
          effi_sale_rate NVARCHAR(1000) NULL,
          effi_mrp NVARCHAR(1000) NULL,
          effi_imp_local NVARCHAR(255) NULL,
          effi_item_type_new NVARCHAR(1000) NULL,
          effi_hsn_gst NVARCHAR(1000) NULL,
          image_name NVARCHAR(500) NULL,
          effi_cbm NVARCHAR(1000) NULL,
          effi_store_type NVARCHAR(1000) NULL,
          effi_promotion_type NVARCHAR(1000) NULL,
          itm_primary_uom_code NVARCHAR(1000) NULL,
          cat_category_code NVARCHAR(1000) NULL,
          cat_variant NVARCHAR(1000) NULL,
          effi_color NVARCHAR(1000) NULL,
          effi_attr_creation_date NVARCHAR(1000) NULL,
          effi_ecom_enabled NVARCHAR(1000) NULL,
          tpi_tp_item_number NVARCHAR(1000) NULL,
          tpi_status_derived NVARCHAR(1000) NULL,
          upload_batch_id NVARCHAR(255) NULL,
          source_file_name NVARCHAR(500) NULL,
          creation_status NVARCHAR(1000) NULL,
          oracle_response NVARCHAR(MAX) NULL,
          pushed_at NVARCHAR(1000) NULL,
          uploaded_by INT NULL,
          created_at NVARCHAR(1000) NULL,
          updated_at NVARCHAR(1000) NULL,
          deleted_at NVARCHAR(1000) NULL,
          effi_item_grade NVARCHAR(1000) NULL,
          effi_ctn_l_cm NVARCHAR(1000) NULL,
          effi_ctn_b_cm NVARCHAR(1000) NULL,
          effi_ctn_h_cm NVARCHAR(1000) NULL,
          effi_company_code NVARCHAR(1000) NULL,
          effi_expiry_days NVARCHAR(1000) NULL,
          effi_system_code NVARCHAR(1000) NULL,
          itm_non_trading_dept NVARCHAR(1000) NULL,
          delivery_days INT NULL,
          effi_act_inact NVARCHAR(1000) NULL,
          itm_item_class_code NVARCHAR(1000) NULL,
          itm_last_update_date NVARCHAR(1000) NULL,
          effi_last_update_date NVARCHAR(1000) NULL,
          item_type NVARCHAR(1000) NULL,
          template_name NVARCHAR(1000) NULL,
          itm_current_phase_code NVARCHAR(1000) NULL,
          itm_list_price_per_unit NVARCHAR(1000) NULL,
          supplier_count INT NULL,
          tpi_tp_type NVARCHAR(1000) NULL,
          rel_item_relationship_type NVARCHAR(1000) NULL,
          tpi_start_date NVARCHAR(1000) NULL,
          rel_start_date_active NVARCHAR(1000) NULL,
          ind_gst_category_set_name NVARCHAR(1000) NULL,
          m99_purch_category_set_name NVARCHAR(1000) NULL,
          cat_department_code NVARCHAR(1000) NULL,
          cat_sub_category_code NVARCHAR(1000) NULL,
          cat_variant_code NVARCHAR(1000) NULL,
          user_cat_department_value NVARCHAR(1000) NULL,
          user_cat_category_value NVARCHAR(1000) NULL,
          user_cat_sub_category_value NVARCHAR(1000) NULL,
          user_cat_variant_value NVARCHAR(1000) NULL,
          actual_cost_category_code NVARCHAR(1000) NULL,
          purchasing_category_code NVARCHAR(1000) NULL,
          container_no NVARCHAR(1000) NULL,
          bcp_inr NVARCHAR(1000) NULL,
          itm_creation_date NVARCHAR(1000) NULL,
          itm_created_by NVARCHAR(1000) NULL,
          itm_last_updated_by NVARCHAR(1000) NULL,
          effi_creation_date NVARCHAR(1000) NULL,
          effi_created_by NVARCHAR(1000) NULL,
          effi_last_updated_by NVARCHAR(1000) NULL,
          non_trading_category_name NVARCHAR(1000) NULL,
          eff_category_code NVARCHAR(1000) NULL,
          itm_item_type NVARCHAR(1000) NULL,
          supplier_number NVARCHAR(1000) NULL,
          ind_gst_category_name NVARCHAR(1000) NULL,
          cat_variant_value NVARCHAR(1000) NULL,
          non_trading_category_code NVARCHAR(1000) NULL,
          synced_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX idx_oracle_im_item_number ON oracle_item_master (itm_item_number);
        CREATE INDEX idx_oracle_im_old_barcode ON oracle_item_master (effi_old_barcode);
        CREATE INDEX idx_oracle_im_dept ON oracle_item_master (cat_department);
        CREATE INDEX idx_oracle_im_cat ON oracle_item_master (cat_category);
        CREATE INDEX idx_oracle_im_subcat ON oracle_item_master (cat_sub_category);
        CREATE INDEX idx_oracle_im_brand ON oracle_item_master (effi_brand);
        CREATE INDEX idx_oracle_im_status ON oracle_item_master (itm_inventory_item_status_code);
        CREATE INDEX idx_oracle_im_imp_local ON oracle_item_master (effi_imp_local);
        CREATE INDEX idx_oracle_im_batch ON oracle_item_master (upload_batch_id);
        CREATE INDEX idx_oracle_im_item_type ON oracle_item_master (item_type);
      END
    `);

    await prisma.$executeRawUnsafe(`
      IF NOT EXISTS (
        SELECT * FROM sys.indexes
        WHERE name = 'idx_oracle_im_item_type'
          AND object_id = OBJECT_ID('oracle_item_master')
      )
      BEGIN
        CREATE INDEX idx_oracle_im_item_type ON oracle_item_master (item_type);
      END
    `);

    await ensureSyncCheckpointsTable();
    console.log("✅ All MSSQL database tables ensured/verified successfully.");

    // Sync all application APIs into api_catalog table in the database
    syncApiCatalogToDb().catch((err) => {
      console.warn("⚠️ API catalog auto-sync notice:", err?.message || err);
    });
  } catch (error: any) {
    console.warn("⚠️ Database tables verification notice:", error?.message || error);
  }
}
