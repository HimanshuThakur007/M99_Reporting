import { useMemo, useState } from "react";
import type { ColDef } from "ag-grid-community";
import {
  AlertCircle,
  Check,
  Clock,
  FilterX,
  Loader2,
  Package,
  ShieldCheck,
  X,
} from "lucide-react";
import GridTable from "../../../components/GridTable/GridTable";
import ReportToolbar from "../../../components/reports/ReportToolbar";
import CompactMultiSelect from "../../../components/ui/CompactMultiSelect";
import { useAuth } from "../../../context/AuthContext";
import type { OptionType } from "../../../context/FilterContext";
import { useOracleItemMaster } from "../hooks/useOracleItemMaster";
import OracleColumnAccessModal from "./OracleColumnAccessModal";

function formatNumber(val: number | null | undefined): string {
  if (val == null || isNaN(val)) return "0";
  return new Intl.NumberFormat("en-IN").format(val);
}

function formatSyncTime(iso: string | null | undefined): string {
  if (!iso) return "Never synced";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function OracleItemMasterReport() {
  const { user } = useAuth();
  const isAdmin = String(user?.role || "").toUpperCase() === "ADMIN";
  const [showColumnAccessModal, setShowColumnAccessModal] = useState(false);

  const {
    filters,
    draftFilters,
    updateDraftFilter,
    applyFilters,
    updateLimit,
    setItemTypeTab,
    resetFilters,
    loadMore,
    rowData,
    summary,
    filterOptions,
    allowedColumns,
    isLoading,
    isLoadingMore,
    isExporting,
    errorMessage,
    refresh,
    handleExport,
  } = useOracleItemMaster();

  const [showFiltersBar, setShowFiltersBar] = useState(false);

  const departmentOptions: OptionType[] = useMemo(
    () => filterOptions.departments.map((d) => ({ value: d, label: d })),
    [filterOptions.departments]
  );

  const brandOptions: OptionType[] = useMemo(
    () => filterOptions.brands.map((b) => ({ value: b, label: b })),
    [filterOptions.brands]
  );

  const statusOptions: OptionType[] = useMemo(
    () => filterOptions.statuses.map((s) => ({ value: s, label: s })),
    [filterOptions.statuses]
  );

  const impLocalOptions: OptionType[] = useMemo(
    () => filterOptions.impLocals.map((i) => ({ value: i, label: i })),
    [filterOptions.impLocals]
  );

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.departments.length > 0) count++;
    if (filters.brands.length > 0) count++;
    if (filters.statuses.length > 0) count++;
    if (filters.impLocals.length > 0) count++;
    return count;
  }, [filters]);

  const hasPendingChanges = useMemo(() => {
    const eq = (a: OptionType[], b: OptionType[]) =>
      a.length === b.length && a.every((v, i) => v.value === b[i]?.value);
    return (
      !eq(draftFilters.departments, filters.departments) ||
      !eq(draftFilters.brands, filters.brands) ||
      !eq(draftFilters.statuses, filters.statuses) ||
      !eq(draftFilters.impLocals, filters.impLocals)
    );
  }, [draftFilters, filters]);

  const columnDefs: ColDef[] = useMemo(() => {
    const hdr =
      "bg-primary text-white font-bold border-r border-slate-600";
    const hdrCenter =
      "bg-primary text-white font-bold text-center border-r border-slate-600";
    const cellText =
      "text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800";
    const cellCenter =
      "text-center text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800";
    const cellRight =
      "text-right font-mono text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800";

    return [
      {
        headerName: "Item Number",
        field: "itmItemNumber",
        pinned: "left",
        width: 145,
        minWidth: 120,
        sortable: true,
        headerClass: hdrCenter,
        cellClass:
          "font-mono font-bold text-center text-primary dark:text-sky-300 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Item Name",
        field: "itemName",
        pinned: "left",
        width: 240,
        minWidth: 180,
        sortable: true,
        headerClass: hdr,
        cellClass:
          "font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800",
      },
      {
        headerName: "Old Barcode",
        field: "effiOldBarcode",
        width: 140,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `font-mono ${cellCenter}`,
      },
      {
        headerName: "Status",
        field: "itmInventoryItemStatusCode",
        width: 110,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: (params: any) => {
          const val = String(params.value || "").toLowerCase();
          return val === "active"
            ? "text-center font-bold text-emerald-700 dark:text-emerald-400 border-r border-slate-200 dark:border-slate-800"
            : "text-center font-medium text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800";
        },
      },
      {
        headerName: "Department",
        field: "catDepartment",
        width: 150,
        sortable: true,
        headerClass: hdr,
        cellClass: `font-semibold ${cellText}`,
      },
      {
        headerName: "Category",
        field: "catCategory",
        width: 165,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Sub Category",
        field: "catSubCategory",
        width: 170,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Variant",
        field: "catVariant",
        width: 175,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Brand",
        field: "effiBrand",
        width: 130,
        sortable: true,
        headerClass: hdr,
        cellClass: `font-medium ${cellText}`,
      },
      {
        headerName: "Brand Status",
        field: "brandStatus",
        width: 120,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Supplier Name",
        field: "suppTradingPartnerName",
        width: 240,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Basic Rate",
        field: "effiBasicRate",
        width: 115,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellRight,
      },
      {
        headerName: "Purchase Rate",
        field: "effiPurRate",
        width: 125,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellRight,
      },
      {
        headerName: "Sale Rate",
        field: "effiSaleRate",
        width: 115,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `font-bold text-emerald-700 dark:text-emerald-400 ${cellRight}`,
      },
      {
        headerName: "MRP",
        field: "effiMrp",
        width: 115,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `font-bold ${cellRight}`,
      },
      {
        headerName: "Price Range",
        field: "effiPriceRangeNew",
        width: 125,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Imp / Local",
        field: "effiImpLocal",
        width: 120,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "HSN / GST",
        field: "effiHsnGst",
        width: 120,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `font-mono ${cellCenter}`,
      },
      {
        headerName: "GST Category",
        field: "gstCategory",
        width: 170,
        sortable: true,
        headerClass: hdr,
        cellClass: `font-mono ${cellText}`,
      },
      {
        headerName: "Material",
        field: "effiMaterial",
        width: 130,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Color",
        field: "effiColor",
        width: 110,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Item Size",
        field: "effiItemSize",
        width: 155,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Inner Pack",
        field: "effiInnerPack",
        width: 105,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Master Pack",
        field: "effiMasterPack",
        width: 110,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "UOM",
        field: "itmPrimaryUomCode",
        width: 95,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Sub Class",
        field: "effiSubClass",
        width: 135,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Power Price",
        field: "effiPowerPrice",
        width: 120,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Launch Date",
        field: "effiLaunchDate",
        width: 115,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "E-Com Enabled",
        field: "effiEcomEnabled",
        width: 125,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Item Grade",
        field: "effiItemGrade",
        width: 115,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Item Type",
        field: "itemType",
        width: 115,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Template Name",
        field: "templateName",
        width: 210,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Item Class Code",
        field: "itmItemClassCode",
        width: 180,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Phase Code",
        field: "itmCurrentPhaseCode",
        width: 135,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "TP Item Number",
        field: "tpiTpItemNumber",
        width: 170,
        sortable: true,
        headerClass: hdr,
        cellClass: `font-mono ${cellText}`,
      },
      {
        headerName: "TP Item Desc",
        field: "tpiTpItemDesc",
        width: 210,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Print Description",
        field: "effiPrintDescription",
        width: 210,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Item Name w/ Shade",
        field: "effiItemNameWithShade",
        width: 220,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Category Code",
        field: "catCategoryCode",
        width: 260,
        sortable: true,
        headerClass: hdr,
        cellClass: `font-mono text-xs ${cellText}`,
      },
      {
        headerName: "CBM",
        field: "effiCbm",
        width: 120,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellRight,
      },
      {
        headerName: "Carton L (cm)",
        field: "effiCtnLCm",
        width: 120,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellRight,
      },
      {
        headerName: "Carton B (cm)",
        field: "effiCtnBCm",
        width: 120,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellRight,
      },
      {
        headerName: "Carton H (cm)",
        field: "effiCtnHCm",
        width: 120,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellRight,
      },
      {
        headerName: "Creation Status",
        field: "creationStatus",
        width: 135,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Upload Batch ID",
        field: "uploadBatchId",
        width: 220,
        sortable: true,
        headerClass: hdr,
        cellClass: `font-mono text-xs ${cellText}`,
      },
      {
        headerName: "Source File",
        field: "sourceFileName",
        width: 240,
        sortable: true,
        headerClass: hdr,
        cellClass: `text-xs ${cellText}`,
      },
      {
        headerName: "Created By",
        field: "itmCreatedBy",
        width: 210,
        sortable: true,
        headerClass: hdr,
        cellClass: `text-xs ${cellText}`,
      },
      {
        headerName: "ID",
        field: "id",
        width: 90,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `font-mono ${cellCenter}`,
      },
      {
        headerName: "Item Code Prefix",
        field: "itemCodePrefix",
        width: 145,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Signage Description",
        field: "signageDescription",
        width: 210,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Registry ID",
        field: "registryId",
        width: 115,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `font-mono ${cellCenter}`,
      },
      {
        headerName: "Effi Item Type New",
        field: "effiItemTypeNew",
        width: 155,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Image Name",
        field: "imageName",
        width: 180,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Store Type",
        field: "effiStoreType",
        width: 135,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Promotion Type",
        field: "effiPromotionType",
        width: 145,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Attr Creation Date",
        field: "effiAttrCreationDate",
        width: 150,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "TP Status Derived",
        field: "tpiStatusDerived",
        width: 145,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Oracle Response",
        field: "oracleResponse",
        width: 240,
        sortable: true,
        headerClass: hdr,
        cellClass: `text-xs ${cellText}`,
      },
      {
        headerName: "Pushed At",
        field: "pushedAt",
        width: 165,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `text-xs ${cellCenter}`,
      },
      {
        headerName: "Uploaded By",
        field: "uploadedBy",
        width: 120,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `font-mono ${cellCenter}`,
      },
      {
        headerName: "Created At",
        field: "createdAt",
        width: 165,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `text-xs ${cellCenter}`,
      },
      {
        headerName: "Updated At",
        field: "updatedAt",
        width: 165,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `text-xs ${cellCenter}`,
      },
      {
        headerName: "Deleted At",
        field: "deletedAt",
        width: 165,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `text-xs ${cellCenter}`,
      },
      {
        headerName: "Company Code",
        field: "effiCompanyCode",
        width: 135,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Expiry Days",
        field: "effiExpiryDays",
        width: 120,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "System Code",
        field: "effiSystemCode",
        width: 135,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Non-Trading Dept",
        field: "itmNonTradingDept",
        width: 155,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Delivery Days",
        field: "deliveryDays",
        width: 125,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `font-mono ${cellCenter}`,
      },
      {
        headerName: "Effi Act/Inact",
        field: "effiActInact",
        width: 125,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Itm Last Update Date",
        field: "itmLastUpdateDate",
        width: 185,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `text-xs ${cellCenter}`,
      },
      {
        headerName: "Effi Last Update Date",
        field: "effiLastUpdateDate",
        width: 185,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `text-xs ${cellCenter}`,
      },
      {
        headerName: "List Price / Unit",
        field: "itmListPricePerUnit",
        width: 135,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellRight,
      },
      {
        headerName: "Supplier Count",
        field: "supplierCount",
        width: 130,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `font-mono ${cellCenter}`,
      },
      {
        headerName: "TP Type",
        field: "tpiTpType",
        width: 120,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Item Relationship Type",
        field: "relItemRelationshipType",
        width: 185,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "TP Start Date",
        field: "tpiStartDate",
        width: 180,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `text-xs ${cellCenter}`,
      },
      {
        headerName: "Rel Start Date Active",
        field: "relStartDateActive",
        width: 180,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `text-xs ${cellCenter}`,
      },
      {
        headerName: "IND GST Cat Set Name",
        field: "indGstCategorySetName",
        width: 175,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "M99 Purch Cat Set Name",
        field: "m99PurchCategorySetName",
        width: 195,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Department Code",
        field: "catDepartmentCode",
        width: 155,
        sortable: true,
        headerClass: hdr,
        cellClass: `font-mono ${cellText}`,
      },
      {
        headerName: "Sub Category Code",
        field: "catSubCategoryCode",
        width: 175,
        sortable: true,
        headerClass: hdr,
        cellClass: `font-mono ${cellText}`,
      },
      {
        headerName: "Variant Code",
        field: "catVariantCode",
        width: 175,
        sortable: true,
        headerClass: hdr,
        cellClass: `font-mono ${cellText}`,
      },
      {
        headerName: "User Cat Department",
        field: "userCatDepartmentValue",
        width: 175,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "User Cat Category",
        field: "userCatCategoryValue",
        width: 175,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "User Cat SubCategory",
        field: "userCatSubCategoryValue",
        width: 195,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "User Cat Variant",
        field: "userCatVariantValue",
        width: 185,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Actual Cost Cat Code",
        field: "actualCostCategoryCode",
        width: 175,
        sortable: true,
        headerClass: hdr,
        cellClass: `font-mono ${cellText}`,
      },
      {
        headerName: "Purchasing Cat Code",
        field: "purchasingCategoryCode",
        width: 175,
        sortable: true,
        headerClass: hdr,
        cellClass: `font-mono ${cellText}`,
      },
      {
        headerName: "Container No",
        field: "containerNo",
        width: 140,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `font-mono ${cellCenter}`,
      },
      {
        headerName: "BCP (INR)",
        field: "bcpInr",
        width: 115,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellRight,
      },
      {
        headerName: "Itm Creation Date",
        field: "itmCreationDate",
        width: 185,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `text-xs ${cellCenter}`,
      },
      {
        headerName: "Itm Last Updated By",
        field: "itmLastUpdatedBy",
        width: 210,
        sortable: true,
        headerClass: hdr,
        cellClass: `text-xs ${cellText}`,
      },
      {
        headerName: "Effi Creation Date",
        field: "effiCreationDate",
        width: 185,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `text-xs ${cellCenter}`,
      },
      {
        headerName: "Effi Created By",
        field: "effiCreatedBy",
        width: 210,
        sortable: true,
        headerClass: hdr,
        cellClass: `text-xs ${cellText}`,
      },
      {
        headerName: "Effi Last Updated By",
        field: "effiLastUpdatedBy",
        width: 210,
        sortable: true,
        headerClass: hdr,
        cellClass: `text-xs ${cellText}`,
      },
      {
        headerName: "Non-Trading Cat Name",
        field: "nonTradingCategoryName",
        width: 185,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Eff Category Code",
        field: "effCategoryCode",
        width: 175,
        sortable: true,
        headerClass: hdr,
        cellClass: `font-mono ${cellText}`,
      },
      {
        headerName: "Itm Item Type",
        field: "itmItemType",
        width: 145,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: cellCenter,
      },
      {
        headerName: "Supplier Number",
        field: "supplierNumber",
        width: 150,
        sortable: true,
        headerClass: hdrCenter,
        cellClass: `font-mono ${cellCenter}`,
      },
      {
        headerName: "IND GST Cat Name",
        field: "indGstCategoryName",
        width: 175,
        sortable: true,
        headerClass: hdr,
        cellClass: `font-mono ${cellText}`,
      },
      {
        headerName: "Cat Variant Value",
        field: "catVariantValue",
        width: 185,
        sortable: true,
        headerClass: hdr,
        cellClass: cellText,
      },
      {
        headerName: "Non-Trading Cat Code",
        field: "nonTradingCategoryCode",
        width: 180,
        sortable: true,
        headerClass: hdr,
        cellClass: `font-mono ${cellText}`,
      },
    ];
  }, []);

  const allColumnOptions = useMemo(
    () =>
      columnDefs
        .filter((c) => Boolean(c.field))
        .map((c) => ({
          field: String(c.field),
          headerName: String(c.headerName || c.field),
        })),
    [columnDefs]
  );

  const visibleColumnDefs = useMemo(() => {
    if (isAdmin || !allowedColumns) return columnDefs;
    const allowedSet = new Set(allowedColumns);
    return columnDefs.filter((c) => c.field && allowedSet.has(String(c.field)));
  }, [columnDefs, isAdmin, allowedColumns]);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      <ReportToolbar
        leftContent={
          <div className="flex flex-wrap items-center gap-1.5">
            <div
              role="tablist"
              aria-label="Item Type"
              className="inline-flex items-center h-7 p-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <button
                type="button"
                role="tab"
                aria-selected={filters.itemType === "trading"}
                onClick={() => setItemTypeTab("trading")}
                className={`h-6 px-2.5 rounded-[4px] text-[11px] font-bold transition-all cursor-pointer ${
                  filters.itemType === "trading"
                    ? "bg-primary text-white shadow-2xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Trading
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filters.itemType === "non_trading"}
                onClick={() => setItemTypeTab("non_trading")}
                className={`h-6 px-2.5 rounded-[4px] text-[11px] font-bold transition-all cursor-pointer ${
                  filters.itemType === "non_trading"
                    ? "bg-primary text-white shadow-2xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Non-Trading
              </button>
            </div>

            <div className="flex items-center gap-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-750 text-slate-600 dark:text-slate-300">
              <Package size={12} className="text-slate-400 shrink-0" />
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Total Items:
              </span>
              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                {formatNumber(summary.totalItems)}
              </span>
            </div>

            <div
              className="hidden xl:flex items-center gap-1 h-7 px-2 rounded-md bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              title={summary.uploadBatchId ? `Batch: ${summary.uploadBatchId}` : undefined}
            >
              <Clock size={12} className="text-slate-400 shrink-0" />
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Synced:
              </span>
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                {formatSyncTime(summary.lastSyncedAt)}
              </span>
            </div>
          </div>
        }
        extraRight={
          isAdmin ? (
            <button
              type="button"
              onClick={() => setShowColumnAccessModal(true)}
              className="flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[11px] font-bold border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-all cursor-pointer"
              title="Control which columns non-admin roles can see in Oracle Item Master"
            >
              <ShieldCheck size={12} />
              <span>Column Access</span>
            </button>
          ) : undefined
        }
        showFiltersBar={showFiltersBar}
        onToggleFilters={() => setShowFiltersBar((prev) => !prev)}
        activeFiltersCount={activeFiltersCount}
        rowLimit={{
          value: filters.limit,
          onChange: updateLimit,
          options: [50, 100, 250, 500],
        }}
        onRefresh={refresh}
        isRefreshing={isLoading}
        onExport={handleExport}
        exportDisabled={rowData.length === 0 || isExporting}
        isExporting={isExporting}
      />

      {/* Collapsible Filter Bar using app's CompactMultiSelect */}
      {showFiltersBar && (
        <div className="bg-white dark:bg-[#0d1424] border-b border-slate-200 dark:border-slate-800 px-3 py-2 shrink-0 animate-fadeIn">
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[165px] space-y-0.5">
              <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Department
              </label>
              <CompactMultiSelect
                options={departmentOptions}
                value={draftFilters.departments}
                onChange={(val) => updateDraftFilter("departments", val)}
                placeholder="All Departments..."
              />
            </div>

            <div className="flex-1 min-w-[165px] space-y-0.5">
              <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Brand
              </label>
              <CompactMultiSelect
                options={brandOptions}
                value={draftFilters.brands}
                onChange={(val) => updateDraftFilter("brands", val)}
                placeholder="All Brands..."
              />
            </div>

            <div className="flex-1 min-w-[155px] space-y-0.5">
              <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Status
              </label>
              <CompactMultiSelect
                options={statusOptions}
                value={draftFilters.statuses}
                onChange={(val) => updateDraftFilter("statuses", val)}
                placeholder="All Statuses..."
              />
            </div>

            <div className="flex-1 min-w-[155px] space-y-0.5">
              <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Sourcing (Imp / Local)
              </label>
              <CompactMultiSelect
                options={impLocalOptions}
                value={draftFilters.impLocals}
                onChange={(val) => updateDraftFilter("impLocals", val)}
                placeholder="All Sourcing..."
              />
            </div>

            {/* Actions: Apply / Clear / Hide */}
            <div className="flex items-center justify-end gap-1.5 shrink-0">
              <button
                type="button"
                onClick={applyFilters}
                className={`h-[30px] px-3 rounded-[3px] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                  hasPendingChanges
                    ? "bg-[#0d6b8b] hover:bg-[#09546e] text-white ring-2 ring-[#0d6b8b]/30"
                    : "bg-[#2878b5] hover:bg-[#1f6398] text-white"
                }`}
              >
                <Check size={12} strokeWidth={2.5} />
                <span>Apply</span>
              </button>
              {(activeFiltersCount > 0 || hasPendingChanges) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  title="Clear All Filters"
                  className="h-[30px] px-2.5 rounded-[3px] bg-[#d94136] hover:bg-[#b83228] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <FilterX size={11} />
                  <span>Clear</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowFiltersBar(false)}
                title="Hide Filter Bar"
                className="h-[30px] px-2 rounded-[3px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-h-0 flex flex-col pt-1 overflow-hidden animate-fadeIn">
        {errorMessage && (
          <div className="mx-3 mb-2 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2 shrink-0">
            <AlertCircle size={15} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex-1 min-h-0 bg-white dark:bg-[#070a13] flex flex-col overflow-hidden">
          {isLoading && rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-slate-400">
              <Loader2 size={24} className="animate-spin text-primary mb-2" />
              <p className="text-xs font-semibold">Loading Oracle Item Master...</p>
            </div>
          ) : rowData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-3">
                <Package size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                No Oracle Item Master Records Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                {activeFiltersCount > 0
                  ? "No items match your current filters. Try resetting filters."
                  : "No Oracle Item Master records found in the database. Run the sync from Data Sync & Summary."}
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0">
              <GridTable
                rowData={rowData}
                columnDefs={visibleColumnDefs}
                compact={true}
                height="100%"
                showToolbar={false}
                autoSizeColumns={false}
                onLoadMore={loadMore}
                loading={isLoading && filters.page === 1}
                isLoadingMore={isLoadingMore}
                reportHeader={{
                  RptName:
                    filters.itemType === "non_trading"
                      ? "ORACLE ITEM MASTER - NON-TRADING"
                      : "ORACLE ITEM MASTER - TRADING",
                }}
              />
            </div>
          )}
        </div>
      </div>

      {isAdmin && (
        <OracleColumnAccessModal
          isOpen={showColumnAccessModal}
          onClose={() => setShowColumnAccessModal(false)}
          columns={allColumnOptions}
          onSaved={refresh}
        />
      )}
    </div>
  );
}
