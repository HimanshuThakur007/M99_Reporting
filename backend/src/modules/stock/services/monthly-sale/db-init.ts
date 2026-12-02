import prisma from "../../../../database/prisma";

export async function ensureMonthlySaleSummariesTableExists() {
  const createSql = `
    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'monthly_sale_summaries')
    BEGIN
      CREATE TABLE monthly_sale_summaries (
        id INT IDENTITY(1,1) PRIMARY KEY,
        month_key NVARCHAR(191),
        branch_code NVARCHAR(191),
        department NVARCHAR(191),
        category NVARCHAR(191),
        sub_category NVARCHAR(191),
        total_opening FLOAT DEFAULT 0,
        total_sale_qty FLOAT DEFAULT 0,
        total_sale_val FLOAT DEFAULT 0,
        record_count INT DEFAULT 0,
        created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX idx_sum_month_key ON monthly_sale_summaries (month_key);
      CREATE INDEX idx_sum_branch_code ON monthly_sale_summaries (branch_code);
      CREATE INDEX idx_sum_department ON monthly_sale_summaries (department);
      CREATE INDEX idx_sum_category ON monthly_sale_summaries (category);
      CREATE INDEX idx_sum_sub_category ON monthly_sale_summaries (sub_category);
      CREATE INDEX idx_sum_combo ON monthly_sale_summaries (month_key, branch_code, department, category);
    END
  `;
  await prisma.$executeRawUnsafe(createSql);
}

export async function refreshMonthlySaleSummaries() {
  await ensureMonthlySaleSummariesTableExists();
  console.log("⚡ Refreshing precomputed monthly sale summaries table...");

  try {
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE monthly_sale_summaries`);
  } catch {
    await prisma.$executeRawUnsafe(`DELETE FROM monthly_sale_summaries`);
  }

  const populateSql = `
    INSERT INTO monthly_sale_summaries (
      month_key, branch_code, department, category, sub_category,
      total_opening, total_sale_qty, total_sale_val, record_count, created_at, updated_at
    )
    SELECT
      month_key,
      branch_code,
      department,
      category,
      sub_category,
      SUM(COALESCE(opening, 0)) as total_opening,
      SUM(COALESCE(sale_qty, 0)) as total_sale_qty,
      SUM(COALESCE(sale_val, 0)) as total_sale_val,
      COUNT(*) as record_count,
      CURRENT_TIMESTAMP,
      CURRENT_TIMESTAMP
    FROM monthly_stock_sales
    GROUP BY month_key, branch_code, department, category, sub_category;
  `;

  await prisma.$executeRawUnsafe(populateSql);
  console.log("✅ Precomputed monthly sale summaries refreshed.");
}

export async function ensureMonthlyStockSalesTableExists() {
  const createSql = `
    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'monthly_stock_sales')
    BEGIN
      CREATE TABLE monthly_stock_sales (
        id INT IDENTITY(1,1) PRIMARY KEY,
        department NVARCHAR(191),
        category NVARCHAR(191),
        sub_category NVARCHAR(191),
        origin NVARCHAR(191),
        branch_code NVARCHAR(191),
        user_code NVARCHAR(191),
        item_det_code NVARCHAR(191),
        fin_year NVARCHAR(191),
        month_key NVARCHAR(191),
        opening FLOAT,
        sale_qty FLOAT,
        sale_val FLOAT,
        created_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX idx_branch_code ON monthly_stock_sales (branch_code);
      CREATE INDEX idx_user_code ON monthly_stock_sales (user_code);
      CREATE INDEX idx_item_det_code ON monthly_stock_sales (item_det_code);
      CREATE INDEX idx_category ON monthly_stock_sales (category);
      CREATE INDEX idx_department ON monthly_stock_sales (department);
      CREATE INDEX idx_month_key ON monthly_stock_sales (month_key);
      CREATE INDEX idx_dept_cat_sub ON monthly_stock_sales (department, category, sub_category);
      CREATE INDEX idx_branch_month ON monthly_stock_sales (branch_code, month_key);
      CREATE INDEX idx_id_desc ON monthly_stock_sales (id DESC);
    END
  `;
  await prisma.$executeRawUnsafe(createSql);
  await ensureMonthlySaleSummariesTableExists();
}
