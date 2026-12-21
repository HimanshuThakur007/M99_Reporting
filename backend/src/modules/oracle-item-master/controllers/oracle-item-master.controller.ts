import { Request, Response } from "express";
import ExcelJS from "exceljs";
import { AuthenticatedRequest } from "../../../middleware/auth.middleware";
import {
  getOracleItemMasterData,
  getOracleItemMasterExportRows,
} from "../services/oracle-item-master.service";
import {
  syncOracleItemMasterToDb,
  getOracleItemMasterDbStatus,
  ORACLE_ITEM_MASTER_COLUMNS,
} from "../services/oracle-item-master-sync.service";
import {
  getOracleItemMasterColumnAccessConfig,
  resolveAllowedColumnsForRole,
  saveOracleItemMasterRoleColumns,
} from "../services/oracle-item-master-column-access.service";

export const getOracleItemMasterHandler = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const {
      page,
      limit,
      departments,
      department,
      brands,
      brand,
      statuses,
      status,
      impLocals,
      impLocal,
    } = req.query;

    const [result, allowedColumns] = await Promise.all([
      getOracleItemMasterData({
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        departments: (departments ?? department) as string,
        brands: (brands ?? brand) as string,
        statuses: (statuses ?? status) as string,
        impLocals: (impLocals ?? impLocal) as string,
      }),
      resolveAllowedColumnsForRole(req.user?.role),
    ]);

    return res.status(200).json({
      ...result,
      allowedColumns,
    });
  } catch (error: any) {
    console.error("[OracleItemMasterController] Error fetching data:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to fetch Oracle Item Master data",
    });
  }
};

export const syncOracleItemMasterHandler = async (_req: Request, res: Response) => {
  try {
    const result = await syncOracleItemMasterToDb();
    return res.status(200).json(result);
  } catch (error: any) {
    console.error("[OracleItemMasterController] Sync failed:", error);
    const statusCode = error?.message?.includes("already in progress") ? 409 : 500;
    return res.status(statusCode).json({
      success: false,
      message: error?.message || "Failed to sync Oracle Item Master from API",
    });
  }
};

export const getOracleItemMasterStatusHandler = async (_req: Request, res: Response) => {
  try {
    const status = await getOracleItemMasterDbStatus();
    return res.status(200).json({ success: true, status });
  } catch (error: any) {
    console.error("[OracleItemMasterController] Failed to get status:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to get Oracle Item Master sync status",
    });
  }
};

const DB_COLUMN_TO_PRISMA_KEY: Record<string, string> = {
  id: "id",
  itm_item_number: "itmItemNumber",
  item_code_prefix: "itemCodePrefix",
  effi_old_barcode: "effiOldBarcode",
  item_name: "itemName",
  tpi_tp_item_desc: "tpiTpItemDesc",
  signage_description: "signageDescription",
  effi_print_description: "effiPrintDescription",
  effi_item_size: "effiItemSize",
  effi_inner_pack: "effiInnerPack",
  effi_master_pack: "effiMasterPack",
  effi_item_name_with_shade: "effiItemNameWithShade",
  supp_trading_partner_name: "suppTradingPartnerName",
  registry_id: "registryId",
  cat_department: "catDepartment",
  cat_category: "catCategory",
  cat_sub_category: "catSubCategory",
  effi_material: "effiMaterial",
  effi_brand: "effiBrand",
  brand_status: "brandStatus",
  effi_sub_class: "effiSubClass",
  effi_price_range_new: "effiPriceRangeNew",
  gst_category: "gstCategory",
  effi_power_price: "effiPowerPrice",
  itm_inventory_item_status_code: "itmInventoryItemStatusCode",
  effi_launch_date: "effiLaunchDate",
  effi_basic_rate: "effiBasicRate",
  effi_pur_rate: "effiPurRate",
  effi_sale_rate: "effiSaleRate",
  effi_mrp: "effiMrp",
  effi_imp_local: "effiImpLocal",
  effi_item_type_new: "effiItemTypeNew",
  effi_hsn_gst: "effiHsnGst",
  image_name: "imageName",
  effi_cbm: "effiCbm",
  effi_store_type: "effiStoreType",
  effi_promotion_type: "effiPromotionType",
  itm_primary_uom_code: "itmPrimaryUomCode",
  cat_category_code: "catCategoryCode",
  cat_variant: "catVariant",
  effi_color: "effiColor",
  effi_attr_creation_date: "effiAttrCreationDate",
  effi_ecom_enabled: "effiEcomEnabled",
  tpi_tp_item_number: "tpiTpItemNumber",
  tpi_status_derived: "tpiStatusDerived",
  upload_batch_id: "uploadBatchId",
  source_file_name: "sourceFileName",
  creation_status: "creationStatus",
  oracle_response: "oracleResponse",
  pushed_at: "pushedAt",
  uploaded_by: "uploadedBy",
  created_at: "createdAt",
  updated_at: "updatedAt",
  deleted_at: "deletedAt",
  effi_item_grade: "effiItemGrade",
  effi_ctn_l_cm: "effiCtnLCm",
  effi_ctn_b_cm: "effiCtnBCm",
  effi_ctn_h_cm: "effiCtnHCm",
  effi_company_code: "effiCompanyCode",
  effi_expiry_days: "effiExpiryDays",
  effi_system_code: "effiSystemCode",
  itm_non_trading_dept: "itmNonTradingDept",
  delivery_days: "deliveryDays",
  effi_act_inact: "effiActInact",
  itm_item_class_code: "itmItemClassCode",
  itm_last_update_date: "itmLastUpdateDate",
  effi_last_update_date: "effiLastUpdateDate",
  item_type: "itemType",
  template_name: "templateName",
  itm_current_phase_code: "itmCurrentPhaseCode",
  itm_list_price_per_unit: "itmListPricePerUnit",
  supplier_count: "supplierCount",
  tpi_tp_type: "tpiTpType",
  rel_item_relationship_type: "relItemRelationshipType",
  tpi_start_date: "tpiStartDate",
  rel_start_date_active: "relStartDateActive",
  ind_gst_category_set_name: "indGstCategorySetName",
  m99_purch_category_set_name: "m99PurchCategorySetName",
  cat_department_code: "catDepartmentCode",
  cat_sub_category_code: "catSubCategoryCode",
  cat_variant_code: "catVariantCode",
  user_cat_department_value: "userCatDepartmentValue",
  user_cat_category_value: "userCatCategoryValue",
  user_cat_sub_category_value: "userCatSubCategoryValue",
  user_cat_variant_value: "userCatVariantValue",
  actual_cost_category_code: "actualCostCategoryCode",
  purchasing_category_code: "purchasingCategoryCode",
  container_no: "containerNo",
  bcp_inr: "bcpInr",
  itm_creation_date: "itmCreationDate",
  itm_created_by: "itmCreatedBy",
  itm_last_updated_by: "itmLastUpdatedBy",
  effi_creation_date: "effiCreationDate",
  effi_created_by: "effiCreatedBy",
  effi_last_updated_by: "effiLastUpdatedBy",
  non_trading_category_name: "nonTradingCategoryName",
  eff_category_code: "effCategoryCode",
  itm_item_type: "itmItemType",
  supplier_number: "supplierNumber",
  ind_gst_category_name: "indGstCategoryName",
  cat_variant_value: "catVariantValue",
  non_trading_category_code: "nonTradingCategoryCode",
};

export const getOracleItemMasterColumnAccessHandler = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const role = req.user?.role;
    const allowedColumns = await resolveAllowedColumnsForRole(role);
    const isAdmin = String(role || "").toUpperCase() === "ADMIN";
    const config = isAdmin ? await getOracleItemMasterColumnAccessConfig() : undefined;

    return res.status(200).json({
      success: true,
      allowedColumns,
      ...(config ? { config } : {}),
    });
  } catch (error: any) {
    console.error("[OracleItemMasterController] Failed to get column access:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to load column access settings",
    });
  }
};

export const saveOracleItemMasterColumnAccessHandler = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const { role, allowedColumns } = req.body || {};
    if (!role || typeof role !== "string") {
      return res.status(400).json({
        success: false,
        message: "Target role is required.",
      });
    }
    if (allowedColumns !== null && !Array.isArray(allowedColumns)) {
      return res.status(400).json({
        success: false,
        message: "allowedColumns must be an array of field names or null.",
      });
    }

    const config = await saveOracleItemMasterRoleColumns(role, allowedColumns);
    return res.status(200).json({
      success: true,
      message: "Column access updated successfully.",
      config,
    });
  } catch (error: any) {
    console.error("[OracleItemMasterController] Failed to save column access:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to save column access settings",
    });
  }
};

export const exportOracleItemMasterExcelHandler = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const {
      departments,
      department,
      brands,
      brand,
      statuses,
      status,
      impLocals,
      impLocal,
    } = req.query;

    const [rows, allowedColumns] = await Promise.all([
      getOracleItemMasterExportRows({
        departments: (departments ?? department) as string,
        brands: (brands ?? brand) as string,
        statuses: (statuses ?? status) as string,
        impLocals: (impLocals ?? impLocal) as string,
      }),
      resolveAllowedColumnsForRole(req.user?.role),
    ]);

    const allowedSet = allowedColumns ? new Set(allowedColumns) : null;
    const exportCols = allowedSet
      ? ORACLE_ITEM_MASTER_COLUMNS.filter((col) => {
          const prismaKey = DB_COLUMN_TO_PRISMA_KEY[col];
          return allowedSet.has(col) || (prismaKey && allowedSet.has(prismaKey));
        })
      : [...ORACLE_ITEM_MASTER_COLUMNS];

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Oracle_Item_Master_${new Date().toISOString().slice(0, 10)}.xlsx"`
    );

    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
      stream: res,
      useStyles: true,
      useSharedStrings: false,
    });
    const worksheet = workbook.addWorksheet("Oracle Item Master");

    worksheet.columns = exportCols.map((col) => ({
      header: col.toUpperCase(),
      key: col,
      width: 22,
    }));

    const headerRow = worksheet.getRow(1);
    headerRow.height = 24;
    headerRow.eachCell((cell) => {
      cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1F4E78" },
      };
      cell.alignment = { vertical: "middle", horizontal: "center" };
    });
    headerRow.commit();

    for (const row of rows as Record<string, any>[]) {
      const record: Record<string, any> = {};
      for (const col of exportCols) {
        const prismaKey = DB_COLUMN_TO_PRISMA_KEY[col];
        record[col] = prismaKey ? row[prismaKey] ?? "" : "";
      }
      worksheet.addRow(record).commit();
    }

    await workbook.commit();
    return res.end();
  } catch (error: any) {
    console.error("[OracleItemMasterController] Export failed:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to export Oracle Item Master Excel",
    });
  }
};
