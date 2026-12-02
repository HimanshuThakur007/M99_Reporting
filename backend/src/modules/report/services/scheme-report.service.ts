import prisma from "../../../database/prisma";

export interface SchemeReportQuery {
  page?: number;
  limit?: number;
  search?: string;
  schmType?: string;
  regStatus?: string;
  branchCode?: number;
}

export const getSchemeReportData = async (query: SchemeReportQuery) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Number(query.limit) > 0 ? Number(query.limit) : 100;
  const skip = (page - 1) * limit;

  const whereClause: any = {};

  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    const sNum = parseInt(s, 10);

    whereClause.OR = [
      ...(isNaN(sNum) ? [] : [{ branchCode: sNum }, { offerType: sNum }]),
      { itmCode: { contains: s } },
      { schmType: { contains: s } },
      { schmCampNm: { contains: s } },
      { schmCampGrp: { contains: s } },
      { groupName: { contains: s } },
      { regStatus: { contains: s } },
      { startDate: { contains: s } },
      { endDate: { contains: s } },
    ];
  }

  if (query.schmType) {
    whereClause.schmType = query.schmType;
  }

  if (query.regStatus) {
    whereClause.regStatus = query.regStatus;
  }

  if (query.branchCode !== undefined && !isNaN(query.branchCode)) {
    whereClause.branchCode = query.branchCode;
  }

  const [totalRecords, data, activeSchemes, distinctGroups] = await Promise.all([
    prisma.schemeMaster.count({ where: whereClause }),
    prisma.schemeMaster.findMany({
      where: whereClause,
      skip,
      take: limit,
      orderBy: [{ schmType: "asc" }, { itmCode: "asc" }],
    }),
    prisma.schemeMaster.count({
      where: { ...whereClause, regStatus: "active" },
    }),
    prisma.schemeMaster.findMany({
      where: whereClause,
      select: { schmCampGrp: true, schmType: true },
      distinct: ["schmCampGrp", "schmType"],
    }),
  ]);

  const uniqueGroups = new Set(distinctGroups.map((g) => g.schmCampGrp).filter(Boolean)).size;
  const uniqueSchemeTypes = new Set(distinctGroups.map((g) => g.schmType).filter(Boolean)).size;

  return {
    success: true,
    data,
    totalRecords,
    page,
    limit,
    totalPages: Math.ceil(totalRecords / limit),
    summary: {
      totalSchemes: totalRecords,
      activeSchemes,
      uniqueGroups,
      uniqueSchemeTypes,
    },
  };
};
