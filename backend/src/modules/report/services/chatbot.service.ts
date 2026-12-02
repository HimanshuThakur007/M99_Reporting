import prisma from "../../../database/prisma";

export const processChatbotQuery = async (message: string) => {
  const normalized = message.toLowerCase();

  // Helper: Levenshtein distance
  const levenshteinDistance = (s1: string, s2: string): number => {
    const m = s1.length;
    const n = s2.length;
    const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (s1[i - 1] === s2[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1];
        } else {
          dp[i][j] = Math.min(
            dp[i - 1][j] + 1,
            dp[i][j - 1] + 1,
            dp[i - 1][j - 1] + 1
          );
        }
      }
    }
    return dp[m][n];
  };

  // Helper: Check similarity of two words
  const areWordsSimilar = (w1: string, w2: string): boolean => {
    if (w1 === w2) return true;
    if (w1.length <= 3 || w2.length <= 3) return w1 === w2;

    const dist = levenshteinDistance(w1, w2);
    const maxLen = Math.max(w1.length, w2.length);
    const sim = 1 - dist / maxLen;
    return sim >= 0.7; // 70% threshold
  };

  // Tokenize user message
  const messageWords = normalized
    .split(/[\s,.\-!?()]+/)
    .map(w => w.trim())
    .filter(w => w.length > 2);

  // 1. Fetch metadata for entity resolution
  const [branches, categories, departments] = await Promise.all([
    prisma.branchMaster.findMany({ select: { branchCode: true, branchName: true } }),
    prisma.item.findMany({ where: { category: { not: null } }, select: { category: true }, distinct: ["category"] }),
    prisma.item.findMany({ where: { department: { not: null } }, select: { department: true }, distinct: ["department"] }),
  ]);

  // 2. Resolve entities from the message
  let matchedBranchCodes: number[] = [];
  let matchedCategories: string[] = [];
  let matchedDepartments: string[] = [];

  // Match branch code or name
  for (const b of branches) {
    const isCodeMentioned = messageWords.includes(String(b.branchCode));
    let isNameMentioned = false;

    if (b.branchName) {
      const branchNameWords = b.branchName.toLowerCase().split(/\s+/);
      isNameMentioned = branchNameWords.some(bw => 
        messageWords.some(mw => areWordsSimilar(mw, bw))
      );
    }

    if (isCodeMentioned || isNameMentioned) {
      matchedBranchCodes.push(b.branchCode);
    }
  }

  // Match category
  for (const c of categories) {
    if (c.category) {
      const catWords = c.category.toLowerCase().split(/\s+/);
      const isMentioned = catWords.some(cw => 
        messageWords.some(mw => areWordsSimilar(mw, cw))
      );
      if (isMentioned) {
        matchedCategories.push(c.category);
      }
    }
  }

  // Match department
  for (const d of departments) {
    if (d.department) {
      const deptWords = d.department.toLowerCase().split(/\s+/);
      const isMentioned = deptWords.some(dw => 
        messageWords.some(mw => areWordsSimilar(mw, dw))
      );
      if (isMentioned) {
        matchedDepartments.push(d.department);
      }
    }
  }


  // 3. Build SQL filters based on resolved entities
  const srWhereClauses: string[] = ["sr.location_id IS NOT NULL AND sr.location_id > 0"];
  const srQueryParams: any[] = [];

  if (matchedBranchCodes.length > 0) {
    srWhereClauses.push(`sr.location_id IN (${matchedBranchCodes.map(() => "?").join(",")})`);
    srQueryParams.push(...matchedBranchCodes);
  }

  const itemWhereClauses: string[] = [];
  const itemQueryParams: any[] = [];

  if (matchedCategories.length > 0) {
    itemWhereClauses.push(`it.category IN (${matchedCategories.map(() => "?").join(",")})`);
    itemQueryParams.push(...matchedCategories);
  }
  if (matchedDepartments.length > 0) {
    itemWhereClauses.push(`it.department IN (${matchedDepartments.map(() => "?").join(",")})`);
    itemQueryParams.push(...matchedDepartments);
  }

  const hasItemFilter = itemWhereClauses.length > 0;
  const combinedParams = hasItemFilter ? [...srQueryParams, ...itemQueryParams] : srQueryParams;
  const whereSql = [...srWhereClauses, ...itemWhereClauses].join(" AND ");

  // 4. Resolve intent
  let responseText = "";
  let details: string[] = [];

  // Intent A: Top Branches
  if (normalized.includes("top branch") || normalized.includes("highest sales branch") || normalized.includes("best branch") || normalized.includes("highest branch")) {
    const topBranchesQuery = hasItemFilter
      ? `
        SELECT sr_agg.location_id as branchCode, COALESCE(bm.branch_name, 'Unknown') as branchName, SUM(sr_agg.salesValue) as salesValue
        FROM (
          SELECT location_id, sku_id, SUM(sale_value) as salesValue
          FROM stock_reports sr
          WHERE ${srWhereClauses.join(" AND ")}
          GROUP BY location_id, sku_id
        ) sr_agg
        INNER JOIN items it ON sr_agg.sku_id = it.item_code
        LEFT JOIN branch_master bm ON sr_agg.location_id = bm.branch_code
        WHERE ${itemWhereClauses.join(" AND ")}
        GROUP BY sr_agg.location_id, bm.branch_name
        ORDER BY salesValue DESC OFFSET 0 ROWS FETCH NEXT 5 ROWS ONLY
      `
      : `
        SELECT sr_agg.location_id as branchCode, COALESCE(bm.branch_name, 'Unknown') as branchName, sr_agg.salesValue
        FROM (
          SELECT location_id, SUM(sale_value) as salesValue
          FROM stock_reports sr
          WHERE ${srWhereClauses.join(" AND ")}
          GROUP BY location_id
        ) sr_agg
        LEFT JOIN branch_master bm ON sr_agg.location_id = bm.branch_code
        ORDER BY salesValue DESC OFFSET 0 ROWS FETCH NEXT 5 ROWS ONLY
      `;
    
    const results = await prisma.$queryRawUnsafe<any[]>(topBranchesQuery, ...combinedParams);
    if (results.length > 0) {
      responseText = "Here are the top performing branches by sales matching your criteria:";
      details = results.map((r, i) => `${i + 1}. **${r.branchName}** (Code: ${r.branchCode}) — **₹${Number(r.salesValue || 0).toLocaleString()}**`);
    } else {
      responseText = "No sales records found matching this criteria.";
    }
  }
  // Intent B: Top Categories
  else if (normalized.includes("top category") || normalized.includes("highest category") || normalized.includes("best category") || normalized.includes("top categories")) {
    const topCategoriesQuery = `
      SELECT COALESCE(it.category, 'Uncategorized') as category, SUM(sr_agg.salesValue) as salesValue
      FROM (
        SELECT sku_id, SUM(sale_value) as salesValue
        FROM stock_reports sr
        WHERE ${srWhereClauses.join(" AND ")}
        GROUP BY sku_id
      ) sr_agg
      INNER JOIN items it ON sr_agg.sku_id = it.item_code
      ${hasItemFilter ? `WHERE ${itemWhereClauses.join(" AND ")}` : ""}
      GROUP BY it.category
      ORDER BY salesValue DESC OFFSET 0 ROWS FETCH NEXT 5 ROWS ONLY
    `;
    const results = await prisma.$queryRawUnsafe<any[]>(topCategoriesQuery, ...combinedParams);
    if (results.length > 0) {
      responseText = "Here are the top categories by sales value:";
      details = results.map((r, i) => `${i + 1}. **${r.category}** — **₹${Number(r.salesValue || 0).toLocaleString()}**`);
    } else {
      responseText = "No categories sales data found matching this criteria.";
    }
  }
  // Intent C: Aggregated stock/sales stats
  else {
    const summaryQuery = hasItemFilter
      ? `
        SELECT 
          SUM(sr.opening_stock) as totalOpeningStock, 
          SUM(sr.opening_stock_value) as totalOpeningStockValue, 
          SUM(sr.sale_qty) as totalSaleQty, 
          SUM(sr.sale_value) as totalSaleValue 
        FROM stock_reports sr
        INNER JOIN items it ON sr.sku_id = it.item_code
        WHERE ${whereSql}
      `
      : `
        SELECT 
          SUM(sr.opening_stock) as totalOpeningStock, 
          SUM(sr.opening_stock_value) as totalOpeningStockValue, 
          SUM(sr.sale_qty) as totalSaleQty, 
          SUM(sr.sale_value) as totalSaleValue 
        FROM stock_reports sr
        WHERE ${whereSql}
      `;

    const summaryResult = await prisma.$queryRawUnsafe<any[]>(summaryQuery, ...combinedParams);
    const summary = summaryResult[0] || {};
    const totOpeningStock = Number(summary.totalOpeningStock || 0);
    const totOpeningStockValue = Number(summary.totalOpeningStockValue || 0);
    const totSaleQty = Number(summary.totalSaleQty || 0);
    const totSaleValue = Number(summary.totalSaleValue || 0);

    // Build friendly context
    let contextDesc = "across all branches and categories";
    const contextParts: string[] = [];
    if (matchedBranchCodes.length > 0) {
      contextParts.push(`Branch: ${matchedBranchCodes.join(", ")}`);
    }
    if (matchedCategories.length > 0) {
      contextParts.push(`Cat: ${matchedCategories.join(", ")}`);
    }
    if (matchedDepartments.length > 0) {
      contextParts.push(`Dept: ${matchedDepartments.join(", ")}`);
    }
    if (contextParts.length > 0) {
      contextDesc = `filtered by **${contextParts.join(" | ")}**`;
    }

    responseText = `Here is the current database stock summary report ${contextDesc}:`;
    details = [
      `📊 **Total Opening Stock**: ${totOpeningStock.toLocaleString()} units`,
      `💰 **Total Opening Stock Value**: ₹${totOpeningStockValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      `🛒 **Total Sale Qty**: ${totSaleQty.toLocaleString()} units`,
      `📈 **Total Sales Value**: ₹${totSaleValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    ];
  }

  return {
    success: true,
    data: {
      responseText,
      details,
    },
  };
};
