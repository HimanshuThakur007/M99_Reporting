import prisma from "../../../../database/prisma";

export async function getStockReports(filters: {
  page?: number;
  limit?: number;
  skuId?: string;
  locationId?: number;
  startDate?: string;
  endDate?: string;
  branchCode?: number[];
  category?: string[];
  subCategory?: string[];
  department?: string[];
}) {
  const page = Number(filters.page) || 1;
  const limit = Number(filters.limit) || 50;
  const skip = (page - 1) * limit;

  const andClauses: any[] = [];

  if (filters.skuId) {
    andClauses.push({
      skuId: {
        contains: filters.skuId.trim(),
      },
    });
  }

  if (filters.locationId) {
    andClauses.push({
      locationId: Number(filters.locationId),
    });
  }

  if (filters.branchCode && filters.branchCode.length > 0) {
    andClauses.push({
      locationId: {
        in: filters.branchCode.map(Number),
      },
    });
  }

  if (filters.startDate || filters.endDate) {
    const statusDate: any = {};
    if (filters.startDate) {
      statusDate.gte = new Date(filters.startDate);
    }
    if (filters.endDate) {
      statusDate.lte = new Date(filters.endDate);
    }
    andClauses.push({ statusDate });
  }

  if (
    (filters.category && filters.category.length > 0) ||
    (filters.subCategory && filters.subCategory.length > 0) ||
    (filters.department && filters.department.length > 0)
  ) {
    const matchedItems = await prisma.item.findMany({
      where: {
        category: filters.category && filters.category.length > 0 ? { in: filters.category } : undefined,
        subCategory: filters.subCategory && filters.subCategory.length > 0 ? { in: filters.subCategory } : undefined,
        department: filters.department && filters.department.length > 0 ? { in: filters.department } : undefined,
      },
      select: { itemCode: true },
    });
    const itemCodes = matchedItems.map((item) => item.itemCode);

    if (itemCodes.length === 0) {
      return {
        data: [],
        summary: {
          totalOpeningStock: 0,
          totalOpeningStockValue: 0,
          totalSaleQty: 0,
          totalSaleValue: 0,
          totalGit: 0,
          totalDo: 0,
          totalSti: 0,
          totalSiteQtys: 0,
          totalDoTransitQtys: 0,
          totalGitTransitQtys: 0,
          totalSaleQty7Days: 0,
          totalSaleVal7Days: 0,
          totalSaleQtyMtd: 0,
          totalSaleValMtd: 0,
          totalSaleQtyPd: 0,
          totalSaleValPd: 0,
          totalPendingPoQty: 0,
          totalBalNonBinStock: 0,
          totalBalBinStock: 0,
        },
        meta: {
          total: 0,
          page,
          limit,
          totalPages: 0,
        },
      };
    }

    andClauses.push({
      skuId: {
        in: itemCodes,
      },
    });
  }

  const where = andClauses.length > 0 ? { AND: andClauses } : {};

  const [data, total, summary] = await Promise.all([
    prisma.stockReport.findMany({
      where,
      skip,
      take: limit,
      orderBy: { statusDate: "desc" },
    }),
    prisma.stockReport.count({ where }),
    prisma.stockReport.aggregate({
      where,
      _sum: {
        openingStock: true,
        openingStockValue: true,
        saleQty: true,
        saleValue: true,
        git: true,
        do: true,
        sti: true,
        siteQtys: true,
        doTransitQtys: true,
        gitTransitQtys: true,
        saleQty7Days: true,
        saleVal7Days: true,
        saleQtyMtd: true,
        saleValMtd: true,
        saleQtyPd: true,
        saleValPd: true,
        pendingPoQty: true,
        balNonBinStock: true,
        balBinStock: true,
      },
    }),
  ]);

  // Extract unique non-null skuIds and locationIds to perform batch lookups
  const skuIds = [...new Set(data.map((r) => r.skuId).filter(Boolean))] as string[];
  const locationIds = [...new Set(data.map((r) => r.locationId).filter(Boolean))] as number[];

  // Fetch matched Items and BranchMasters in parallel
  const [items, branches] = await Promise.all([
    skuIds.length > 0
      ? prisma.item.findMany({
          where: { itemCode: { in: skuIds } },
          select: {
            itemCode: true,
            itemName: true,
            category: true,
            subCategory: true,
            department: true,
          },
        })
      : [],
    locationIds.length > 0
      ? prisma.branchMaster.findMany({
          where: { branchCode: { in: locationIds } },
          select: {
            branchCode: true,
            branchName: true,
          },
        })
      : [],
  ]);

  // Create lookup maps
  const itemsMap = new Map(items.map((item) => [item.itemCode, item]));
  const branchesMap = new Map(branches.map((b) => [b.branchCode, b]));

  // Merge the details into each report row
  const enrichedData = data.map((report) => {
    const item = report.skuId ? itemsMap.get(report.skuId) : null;
    const branch = report.locationId ? branchesMap.get(report.locationId) : null;
    return {
      ...report,
      itemName: item?.itemName || "-",
      category: item?.category || "-",
      subcategory: item?.subCategory || "-",
      department: item?.department || "-",
      branchName: branch?.branchName || "-",
    };
  });

  return {
    data: enrichedData,
    summary: {
      totalOpeningStock: summary._sum.openingStock || 0,
      totalOpeningStockValue: summary._sum.openingStockValue || 0,
      totalSaleQty: summary._sum.saleQty || 0,
      totalSaleValue: summary._sum.saleValue || 0,
      totalGit: summary._sum.git || 0,
      totalDo: summary._sum.do || 0,
      totalSti: summary._sum.sti || 0,
      totalSiteQtys: summary._sum.siteQtys || 0,
      totalDoTransitQtys: summary._sum.doTransitQtys || 0,
      totalGitTransitQtys: summary._sum.gitTransitQtys || 0,
      totalSaleQty7Days: summary._sum.saleQty7Days || 0,
      totalSaleVal7Days: summary._sum.saleVal7Days || 0,
      totalSaleQtyMtd: summary._sum.saleQtyMtd || 0,
      totalSaleValMtd: summary._sum.saleValMtd || 0,
      totalSaleQtyPd: summary._sum.saleQtyPd || 0,
      totalSaleValPd: summary._sum.saleValPd || 0,
      totalPendingPoQty: summary._sum.pendingPoQty || 0,
      totalBalNonBinStock: summary._sum.balNonBinStock || 0,
      totalBalBinStock: summary._sum.balBinStock || 0,
    },
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}
