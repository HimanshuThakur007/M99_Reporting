import prisma from "../../../database/prisma";

export interface BranchMasterQuery {
  page?: number;
  limit?: number;
  search?: string;
  state?: string;
  city?: string;
  userStatus?: string;
}

export const getBranchMasterData = async (query: BranchMasterQuery) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Number(query.limit) > 0 ? Number(query.limit) : 100;
  const skip = (page - 1) * limit;

  const whereClause: any = {};

  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    const sNum = parseInt(s, 10);

    whereClause.OR = [
      ...(isNaN(sNum) ? [] : [{ branchCode: sNum }]),
      { branchName: { contains: s } },
      { shortName: { contains: s } },
      { city: { contains: s } },
      { state: { contains: s } },
      { gstNumber: { contains: s } },
      { whStoreCode: { contains: s } },
      { storeGrade: { contains: s } },
    ];
  }

  if (query.state) {
    whereClause.state = query.state;
  }

  if (query.city) {
    whereClause.city = query.city;
  }

  if (query.userStatus) {
    whereClause.userStatus = query.userStatus;
  }

  const [totalRecords, data] = await Promise.all([
    prisma.branchMaster.count({ where: whereClause }),
    prisma.branchMaster.findMany({
      where: whereClause,
      skip,
      take: limit,
      orderBy: { branchCode: "asc" },
    }),
  ]);

  return {
    success: true,
    data,
    totalRecords,
    page,
    limit,
    totalPages: Math.ceil(totalRecords / limit),
  };
};
