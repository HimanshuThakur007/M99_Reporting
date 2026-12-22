import { z } from "zod";

const zMultiString = z.preprocess((val) => {
  if (!val) return undefined;
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    if (val.trim() === "") return undefined;
    return val.split(",").map((s) => s.trim()).filter((s) => s !== "");
  }
  return undefined;
}, z.array(z.string()).optional());

const zMultiInt = z.preprocess((val) => {
  if (!val) return undefined;
  if (Array.isArray(val)) {
    return val.map((v) => parseInt(String(v), 10)).filter((n) => !isNaN(n));
  }
  if (typeof val === "string") {
    if (val.trim() === "") return undefined;
    return val.split(",").map((v) => parseInt(v.trim(), 10)).filter((n) => !isNaN(n));
  }
  if (typeof val === "number") return [val];
  return undefined;
}, z.array(z.number()).optional());

export const getDropdownOptionsQuerySchema = z.object({
  category: zMultiString,
});

export type GetDropdownOptionsQueryInput = z.infer<typeof getDropdownOptionsQuerySchema>;

export const getBranchMasterQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 100)),
  search: z.string().optional(),
  state: z.string().optional(),
  city: z.string().optional(),
  userStatus: z.string().optional(),
});

export type GetBranchMasterQueryInput = z.infer<typeof getBranchMasterQuerySchema>;

export const getSchemeReportQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 100)),
  search: z.string().optional(),
  schmType: z.string().optional(),
  regStatus: z.string().optional(),
  branchCode: z
    .string()
    .optional()
    .transform((val) => (val !== undefined && val !== "" ? parseInt(val, 10) : undefined)),
});

export type GetSchemeReportQueryInput = z.infer<typeof getSchemeReportQuerySchema>;

export const getDashboardSummaryQuerySchema = z.object({
  branchCode: zMultiInt,
  category: zMultiString,
  subCategory: zMultiString,
  department: zMultiString,
  sourcing: zMultiString,
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export type GetDashboardSummaryQueryInput = z.infer<typeof getDashboardSummaryQuerySchema>;

const zSingleString = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((val) => {
    if (Array.isArray(val)) return val[0];
    return val;
  });

export const exportExcelQuerySchema = z.object({
  reportType: z.enum([
    "ledger",
    "target-achievement",
    "monthly-sale",
    "branch-master",
    "branch-day-date-sale",
  ]),
  branchCode: zMultiInt,
  category: zMultiString,
  subCategory: zMultiString,
  department: zMultiString,
  startDate: zSingleString,
  endDate: zSingleString,
  skuId: zSingleString,
  locationId: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : undefined)),
  itemSearch: zSingleString,
  monthYear: zSingleString,
  reportSubType: zSingleString,
});

export type ExportExcelQueryInput = z.infer<typeof exportExcelQuerySchema>;

export const getTargetAchievementQuerySchema = z.object({
  monthYear: z.string().optional(),
  branchCode: zMultiInt,
  category: zMultiString,
  subCategory: zMultiString,
  department: zMultiString,
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export type GetTargetAchievementQueryInput = z.infer<typeof getTargetAchievementQuerySchema>;

export const saveTargetConfigBodySchema = z.object({
  monthYear: z.string(),
  date: z.string(),
  totalTarget: z.number(),
  totalDays: z.number(),
  noOfDaysGone: z.number(),
  departmentTargets: z.array(
    z.object({
      department: z.string(),
      contributionPercent: z.number(),
      ttlQty: z.number().optional(),
      ttlValue: z.number().optional(),
    })
  ),
});

export type SaveTargetConfigBodyInput = z.infer<typeof saveTargetConfigBodySchema>;

export const getDayWiseStoreSaleQuerySchema = z.object({
  monthYear: z.string().optional(),
  finYear: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  branches: z.union([z.string(), z.array(z.string())]).optional(),
  regions: z.union([z.string(), z.array(z.string())]).optional(),
});

export type GetDayWiseStoreSaleQueryInput = z.infer<typeof getDayWiseStoreSaleQuerySchema>;





