import { Request, Response } from "express";
import ExcelJS from "exceljs";
import { AuthenticatedRequest } from "../../../middleware/auth.middleware";
import {
  getOracleItemMasterData,
  streamOracleItemMasterExcel,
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
      itemType,
    } = req.query;

    const allowedColumns = await resolveAllowedColumnsForRole(req.user?.role);
    const result = await getOracleItemMasterData(
      {
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        departments: (departments ?? department) as string,
        brands: (brands ?? brand) as string,
        statuses: (statuses ?? status) as string,
        impLocals: (impLocals ?? impLocal) as string,
        itemType: itemType as string,
      },
      allowedColumns
    );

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

const DB_COLUMN_TO_HEADER_NAME: Record<string, string> = {
  id: "ID",
  itm_item_number: "Item Number",
  item_code_prefix: "Item Code Prefix",
  effi_old_barcode: "Old Barcode",
  item_name: "Item Name",
  tpi_tp_item_desc: "TP Item Desc",
  signage_description: "Signage Description",
  effi_print_description: "Print Description",
  effi_item_size: "Item Size",
  effi_inner_pack: "Inner Pack",
  effi_master_pack: "Master Pack",
  effi_item_name_with_shade: "Item Name w/ Shade",
  supp_trading_partner_name: "Supplier Name",
  registry_id: "Registry ID",
  cat_department: "Department",
  cat_category: "Category",
  cat_sub_category: "Sub Category",
  effi_material: "Material",
  effi_brand: "Brand",
  brand_status: "Brand Status",
  effi_sub_class: "Sub Class",
  effi_price_range_new: "Price Range",
  gst_category: "GST Category",
  effi_power_price: "Power Price",
  itm_inventory_item_status_code: "Status",
  effi_launch_date: "Launch Date",
  effi_basic_rate: "Basic Rate",
  effi_pur_rate: "Purchase Rate",
  effi_sale_rate: "Sale Rate",
  effi_mrp: "MRP",
  effi_imp_local: "Imp / Local",
  effi_item_type_new: "Effi Item Type New",
  effi_hsn_gst: "HSN / GST",
  image_name: "Image Name",
  effi_cbm: "CBM",
  effi_store_type: "Store Type",
  effi_promotion_type: "Promotion Type",
  itm_primary_uom_code: "UOM",
  cat_category_code: "Category Code",
  cat_variant: "Variant",
  effi_color: "Color",
  effi_attr_creation_date: "Attr Creation Date",
  effi_ecom_enabled: "E-Com Enabled",
  tpi_tp_item_number: "TP Item Number",
  tpi_status_derived: "TP Status Derived",
  upload_batch_id: "Upload Batch ID",
  source_file_name: "Source File",
  creation_status: "Creation Status",
  oracle_response: "Oracle Response",
  pushed_at: "Pushed At",
  uploaded_by: "Uploaded By",
  created_at: "Created At",
  updated_at: "Updated At",
  deleted_at: "Deleted At",
  effi_item_grade: "Item Grade",
  effi_ctn_l_cm: "Carton L (cm)",
  effi_ctn_b_cm: "Carton B (cm)",
  effi_ctn_h_cm: "Carton H (cm)",
  effi_company_code: "Company Code",
  effi_expiry_days: "Expiry Days",
  effi_system_code: "System Code",
  itm_non_trading_dept: "Non-Trading Dept",
  delivery_days: "Delivery Days",
  effi_act_inact: "Effi Act/Inact",
  itm_item_class_code: "Item Class Code",
  itm_last_update_date: "Itm Last Update Date",
  effi_last_update_date: "Effi Last Update Date",
  item_type: "Item Type",
  template_name: "Template Name",
  itm_current_phase_code: "Phase Code",
  itm_list_price_per_unit: "List Price / Unit",
  supplier_count: "Supplier Count",
  tpi_tp_type: "TP Type",
  rel_item_relationship_type: "Item Relationship Type",
  tpi_start_date: "TP Start Date",
  rel_start_date_active: "Rel Start Date Active",
  ind_gst_category_set_name: "IND GST Cat Set Name",
  m99_purch_category_set_name: "M99 Purch Cat Set Name",
  cat_department_code: "Department Code",
  cat_sub_category_code: "Sub Category Code",
  cat_variant_code: "Variant Code",
  user_cat_department_value: "User Cat Department",
  user_cat_category_value: "User Cat Category",
  user_cat_sub_category_value: "User Cat SubCategory",
  user_cat_variant_value: "User Cat Variant",
  actual_cost_category_code: "Actual Cost Cat Code",
  purchasing_category_code: "Purchasing Cat Code",
  container_no: "Container No",
  bcp_inr: "BCP (INR)",
  itm_creation_date: "Itm Creation Date",
  itm_created_by: "Created By",
  itm_last_updated_by: "Itm Last Updated By",
  effi_creation_date: "Effi Creation Date",
  effi_created_by: "Effi Created By",
  effi_last_updated_by: "Effi Last Updated By",
  non_trading_category_name: "Non-Trading Cat Name",
  eff_category_code: "Eff Category Code",
  itm_item_type: "Itm Item Type",
  supplier_number: "Supplier Number",
  ind_gst_category_name: "IND GST Cat Name",
  cat_variant_value: "Cat Variant Value",
  non_trading_category_code: "Non-Trading Cat Code",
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

function parseExportContext(req: AuthenticatedRequest) {
  const {
    departments,
    department,
    brands,
    brand,
    statuses,
    status,
    impLocals,
    impLocal,
    itemType,
  } = req.query;

  const deptFilter = String(departments ?? department ?? "").trim();
  const brandFilter = String(brands ?? brand ?? "").trim();
  const statusFilter = String(statuses ?? status ?? "").trim();
  const impLocalFilter = String(impLocals ?? impLocal ?? "").trim();
  const itemTypeRaw = String(itemType ?? "").trim();

  const appliedFilterParts: string[] = [];
  if (itemTypeRaw) {
    const normalizedType = itemTypeRaw.toLowerCase();
    const typeLabel =
      normalizedType === "trading"
        ? "Trading"
        : normalizedType === "non_trading" ||
            normalizedType === "non-trading" ||
            normalizedType === "nontrading" ||
            normalizedType === "non trading"
          ? "Non-Trading"
          : itemTypeRaw;
    appliedFilterParts.push(`Item Type: ${typeLabel}`);
  }
  if (deptFilter) appliedFilterParts.push(`Department: ${deptFilter}`);
  if (brandFilter) appliedFilterParts.push(`Brand: ${brandFilter}`);
  if (statusFilter) appliedFilterParts.push(`Status: ${statusFilter}`);
  if (impLocalFilter) appliedFilterParts.push(`Sourcing (Imp/Local): ${impLocalFilter}`);

  return {
    query: {
      departments: deptFilter || undefined,
      brands: brandFilter || undefined,
      statuses: statusFilter || undefined,
      impLocals: impLocalFilter || undefined,
      itemType: itemTypeRaw || undefined,
    },
    appliedFilterParts,
  };
}

function resolveExportColumns(allowedColumns: string[] | null): string[] {
  const allowedSet = allowedColumns ? new Set(allowedColumns) : null;
  return allowedSet
    ? ORACLE_ITEM_MASTER_COLUMNS.filter((col) => {
        const prismaKey = DB_COLUMN_TO_PRISMA_KEY[col];
        return allowedSet.has(col) || (prismaKey && allowedSet.has(prismaKey));
      })
    : [...ORACLE_ITEM_MASTER_COLUMNS];
}

export const exportOracleItemMasterExcelHandler = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const { query, appliedFilterParts } = parseExportContext(req);
    const allowedColumns = await resolveAllowedColumnsForRole(req.user?.role);
    const exportCols = resolveExportColumns(allowedColumns);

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
      key: col,
      width: 22,
    }));

    if (appliedFilterParts.length > 0) {
      const titleRow = worksheet.addRow(["ORACLE ITEM MASTER"]);
      titleRow.height = 22;
      const titleCell = titleRow.getCell(1);
      titleCell.font = { name: "Arial", size: 12, bold: true, color: { argb: "FF1F4E78" } };
      titleRow.commit();

      const filterRow = worksheet.addRow([
        `Applied Filters: ${appliedFilterParts.join("  |  ")}`,
      ]);
      filterRow.height = 20;
      const filterCell = filterRow.getCell(1);
      filterCell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF1E293B" } };
      filterCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE2E8F0" },
      };
      filterCell.alignment = { vertical: "middle", horizontal: "left" };
      filterRow.commit();

      worksheet.addRow([]).commit();
    }

    const headerRow = worksheet.addRow(
      exportCols.map((col) => DB_COLUMN_TO_HEADER_NAME[col] || col.toUpperCase())
    );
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

    await streamOracleItemMasterExcel({
      query,
      exportCols,
      worksheet,
      res,
    });

    await workbook.commit();
    return res.end();
  } catch (error: any) {
    console.error("[OracleItemMasterController] Export failed:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error?.message || "Failed to export Oracle Item Master Excel",
      });
    }
    return res.end();
  }
};
