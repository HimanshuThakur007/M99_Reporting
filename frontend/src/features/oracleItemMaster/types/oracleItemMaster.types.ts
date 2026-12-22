export interface OracleItemMasterRow {
  id: number;
  itmItemNumber: string | null;
  itemCodePrefix: string | null;
  effiOldBarcode: string | null;
  itemName: string | null;
  tpiTpItemDesc: string | null;
  signageDescription: string | null;
  effiPrintDescription: string | null;
  effiItemSize: string | null;
  effiInnerPack: string | null;
  effiMasterPack: string | null;
  effiItemNameWithShade: string | null;
  suppTradingPartnerName: string | null;
  registryId: number | null;
  catDepartment: string | null;
  catCategory: string | null;
  catSubCategory: string | null;
  effiMaterial: string | null;
  effiBrand: string | null;
  brandStatus: string | null;
  effiSubClass: string | null;
  effiPriceRangeNew: string | null;
  gstCategory: string | null;
  effiPowerPrice: string | null;
  itmInventoryItemStatusCode: string | null;
  effiLaunchDate: string | null;
  effiBasicRate: string | null;
  effiPurRate: string | null;
  effiSaleRate: string | null;
  effiMrp: string | null;
  effiImpLocal: string | null;
  effiItemTypeNew: string | null;
  effiHsnGst: string | null;
  imageName: string | null;
  effiCbm: string | null;
  effiStoreType: string | null;
  effiPromotionType: string | null;
  itmPrimaryUomCode: string | null;
  catCategoryCode: string | null;
  catVariant: string | null;
  effiColor: string | null;
  effiAttrCreationDate: string | null;
  effiEcomEnabled: string | null;
  tpiTpItemNumber: string | null;
  tpiStatusDerived: string | null;
  uploadBatchId: string | null;
  sourceFileName: string | null;
  creationStatus: string | null;
  oracleResponse: string | null;
  pushedAt: string | null;
  uploadedBy: number | null;
  createdAt: string | null;
  updatedAt: string | null;
  deletedAt: string | null;
  effiItemGrade: string | null;
  effiCtnLCm: string | null;
  effiCtnBCm: string | null;
  effiCtnHCm: string | null;
  effiCompanyCode: string | null;
  effiExpiryDays: string | null;
  effiSystemCode: string | null;
  itmNonTradingDept: string | null;
  deliveryDays: number | null;
  effiActInact: string | null;
  itmItemClassCode: string | null;
  itmLastUpdateDate: string | null;
  effiLastUpdateDate: string | null;
  itemType: string | null;
  templateName: string | null;
  itmCurrentPhaseCode: string | null;
  itmListPricePerUnit: string | null;
  supplierCount: number | null;
  tpiTpType: string | null;
  relItemRelationshipType: string | null;
  tpiStartDate: string | null;
  relStartDateActive: string | null;
  indGstCategorySetName: string | null;
  m99PurchCategorySetName: string | null;
  catDepartmentCode: string | null;
  catSubCategoryCode: string | null;
  catVariantCode: string | null;
  userCatDepartmentValue: string | null;
  userCatCategoryValue: string | null;
  userCatSubCategoryValue: string | null;
  userCatVariantValue: string | null;
  actualCostCategoryCode: string | null;
  purchasingCategoryCode: string | null;
  containerNo: string | null;
  bcpInr: string | null;
  itmCreationDate: string | null;
  itmCreatedBy: string | null;
  itmLastUpdatedBy: string | null;
  effiCreationDate: string | null;
  effiCreatedBy: string | null;
  effiLastUpdatedBy: string | null;
  nonTradingCategoryName: string | null;
  effCategoryCode: string | null;
  itmItemType: string | null;
  supplierNumber: string | null;
  indGstCategoryName: string | null;
  catVariantValue: string | null;
  nonTradingCategoryCode: string | null;
  syncedAt: string;
}

export interface OracleItemMasterSummary {
  totalItems: number;
  activeItems: number;
  uniqueDepartments: number;
  uniqueBrands: number;
  lastSyncedAt: string | null;
  uploadBatchId: string | null;
}

export interface OracleItemMasterFilterOptions {
  departments: string[];
  brands: string[];
  statuses: string[];
  impLocals: string[];
}

export interface OracleItemMasterColumnAccessConfig {
  defaultNonAdminColumns: string[] | null;
  roleColumns: Record<string, string[] | null>;
}

export interface OracleItemMasterResponse {
  success: boolean;
  data: OracleItemMasterRow[];
  totalRecords: number;
  page: number;
  limit: number;
  totalPages: number;
  summary: OracleItemMasterSummary;
  filterOptions: OracleItemMasterFilterOptions;
  allowedColumns?: string[] | null;
}

import type { OptionType } from "../../../context/FilterContext";

export type OracleItemTypeTab = "trading" | "non_trading";

export interface OracleItemMasterFilters {
  page: number;
  limit: number;
  itemType: OracleItemTypeTab;
  departments: OptionType[];
  brands: OptionType[];
  statuses: OptionType[];
  impLocals: OptionType[];
}
