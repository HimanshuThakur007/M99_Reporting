import prisma from "../../../database/prisma";

export const getDropdownOptionsData = async (query?: { category?: string[] }) => {
  const categoriesFilter = query?.category;

  const [branches, states, cities, categories, subcategories, departments, vendors, months] = await Promise.all([
    // Branches (only valid ones)
    prisma.branchMaster.findMany({
      where: { branchCode: { gt: 0 } },
      select: { branchCode: true, branchName: true },
      orderBy: { branchName: "asc" },
    }),
    // States
    prisma.branchMaster.findMany({
      where: { branchCode: { gt: 0 }, state: { not: null, notIn: [""] } },
      select: { state: true },
      distinct: ["state"],
      orderBy: { state: "asc" },
    }),
    // Cities
    prisma.branchMaster.findMany({
      where: { branchCode: { gt: 0 }, city: { not: null, notIn: [""] } },
      select: { city: true },
      distinct: ["city"],
      orderBy: { city: "asc" },
    }),
    // Categories
    prisma.item.findMany({
      where: { category: { not: null, notIn: [""] } },
      select: { category: true },
      distinct: ["category"],
      orderBy: { category: "asc" },
    }),
    // Subcategories (filtered by selected categories if provided)
    prisma.item.findMany({
      where: { 
        subCategory: { not: null, notIn: [""] },
        ...(categoriesFilter && categoriesFilter.length > 0 
          ? { category: { in: categoriesFilter } } 
          : {})
      },
      select: { subCategory: true },
      distinct: ["subCategory"],
      orderBy: { subCategory: "asc" },
    }),
    // Departments
    prisma.item.findMany({
      where: { department: { not: null, notIn: [""] } },
      select: { department: true },
      distinct: ["department"],
      orderBy: { department: "asc" },
    }),
    // Vendors
    prisma.item.findMany({
      where: { supplierName: { not: null, notIn: [""] } },
      select: { supplierName: true },
      distinct: ["supplierName"],
      orderBy: { supplierName: "asc" },
    }),
    // Available Months from agg_sale_day
    prisma.$queryRawUnsafe<any[]>(`
      SELECT DISTINCT
        FORMAT(sale_date, 'yyyy-MM') AS [yearMonth],
        LEFT(DATENAME(month, sale_date), 3) AS [shortMonth],
        RIGHT(CAST(YEAR(sale_date) AS VARCHAR(4)), 2) AS [twoDigitYear]
      FROM agg_sale_day WITH (NOLOCK)
      ORDER BY [yearMonth] DESC
    `).catch(() => []),
  ]);

  const cleanDistinct = (vals: Array<string | null | undefined>) => {
    const seen = new Set<string>();
    for (const v of vals) {
      const trimmed = (v || "").trim();
      if (trimmed) seen.add(trimmed);
    }
    return Array.from(seen)
      .sort((a, b) => a.localeCompare(b))
      .map((val) => ({ value: val, label: val }));
  };

  return {
    success: true,
    data: {
      branches: branches.map((b) => ({ value: b.branchCode, label: `${b.branchCode} - ${b.branchName}` })),
      states: cleanDistinct(states.map((s) => s.state)),
      cities: cleanDistinct(cities.map((c) => c.city)),
      categories: categories.map((c) => ({ value: c.category, label: c.category })),
      subcategories: subcategories.map((s) => ({ value: s.subCategory, label: s.subCategory })),
      departments: departments.map((d) => ({ value: d.department, label: d.department })),
      vendors: vendors.map((v) => ({ value: v.supplierName, label: v.supplierName })),
      months: (months || []).map((m: any) => ({
        value: m.yearMonth,
        label: `${m.shortMonth}-${m.twoDigitYear}`,
      })),
    },
  };
};

/**
 * Fetch all distinct subcategories mapped to their parent categories.
 * Allows frontend to load once and filter subcategories client-side by category.
 */
export const getAllSubcategoriesData = async () => {
  const rows = await prisma.$queryRawUnsafe<any[]>(`
    SELECT DISTINCT
      category,
      sub_category AS subCategory
    FROM items WITH (NOLOCK)
    WHERE sub_category IS NOT NULL
      AND LTRIM(RTRIM(sub_category)) <> ''
    ORDER BY sub_category ASC, category ASC
  `);

  const map = new Map<string, Set<string>>();
  for (const r of rows || []) {
    const sub = String(r.subCategory).trim();
    const cat = r.category ? String(r.category).trim() : "";
    if (!map.has(sub)) {
      map.set(sub, new Set<string>());
    }
    if (cat) {
      map.get(sub)!.add(cat);
    }
  }

  const data = Array.from(map.entries()).map(([sub, cats]) => ({
    value: sub,
    label: sub,
    categories: Array.from(cats),
  }));

  return {
    success: true,
    data,
  };
};
