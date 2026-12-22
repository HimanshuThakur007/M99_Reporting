import sql from "mssql";
import prisma, { buildMssqlConfig } from "../../../database/prisma";
import { createAsyncMutex } from "../../../utils/syncDbHelpers";
import { invalidateOracleItemMasterMetaCache } from "./oracle-item-master.service";

const ORACLE_ITEM_MASTER_API_URL =
  "https://market99.tech/my-app/backend/public/api/item-master-format";

const syncMutex = createAsyncMutex();
let isSyncInProgress = false;

export const ORACLE_ITEM_MASTER_COLUMNS = [
  "id",
  "itm_item_number",
  "item_code_prefix",
  "effi_old_barcode",
  "item_name",
  "tpi_tp_item_desc",
  "signage_description",
  "effi_print_description",
  "effi_item_size",
  "effi_inner_pack",
  "effi_master_pack",
  "effi_item_name_with_shade",
  "supp_trading_partner_name",
  "registry_id",
  "cat_department",
  "cat_category",
  "cat_sub_category",
  "effi_material",
  "effi_brand",
  "brand_status",
  "effi_sub_class",
  "effi_price_range_new",
  "gst_category",
  "effi_power_price",
  "itm_inventory_item_status_code",
  "effi_launch_date",
  "effi_basic_rate",
  "effi_pur_rate",
  "effi_sale_rate",
  "effi_mrp",
  "effi_imp_local",
  "effi_item_type_new",
  "effi_hsn_gst",
  "image_name",
  "effi_cbm",
  "effi_store_type",
  "effi_promotion_type",
  "itm_primary_uom_code",
  "cat_category_code",
  "cat_variant",
  "effi_color",
  "effi_attr_creation_date",
  "effi_ecom_enabled",
  "tpi_tp_item_number",
  "tpi_status_derived",
  "upload_batch_id",
  "source_file_name",
  "creation_status",
  "oracle_response",
  "pushed_at",
  "uploaded_by",
  "created_at",
  "updated_at",
  "deleted_at",
  "effi_item_grade",
  "effi_ctn_l_cm",
  "effi_ctn_b_cm",
  "effi_ctn_h_cm",
  "effi_company_code",
  "effi_expiry_days",
  "effi_system_code",
  "itm_non_trading_dept",
  "delivery_days",
  "effi_act_inact",
  "itm_item_class_code",
  "itm_last_update_date",
  "effi_last_update_date",
  "item_type",
  "template_name",
  "itm_current_phase_code",
  "itm_list_price_per_unit",
  "supplier_count",
  "tpi_tp_type",
  "rel_item_relationship_type",
  "tpi_start_date",
  "rel_start_date_active",
  "ind_gst_category_set_name",
  "m99_purch_category_set_name",
  "cat_department_code",
  "cat_sub_category_code",
  "cat_variant_code",
  "user_cat_department_value",
  "user_cat_category_value",
  "user_cat_sub_category_value",
  "user_cat_variant_value",
  "actual_cost_category_code",
  "purchasing_category_code",
  "container_no",
  "bcp_inr",
  "itm_creation_date",
  "itm_created_by",
  "itm_last_updated_by",
  "effi_creation_date",
  "effi_created_by",
  "effi_last_updated_by",
  "non_trading_category_name",
  "eff_category_code",
  "itm_item_type",
  "supplier_number",
  "ind_gst_category_name",
  "cat_variant_value",
  "non_trading_category_code",
] as const;

const INT_COLUMNS = new Set([
  "id",
  "registry_id",
  "uploaded_by",
  "delivery_days",
  "supplier_count",
]);

const MAX_NVARCHAR_COLUMNS = new Set([
  "item_name",
  "tpi_tp_item_desc",
  "signage_description",
  "effi_print_description",
  "effi_item_name_with_shade",
  "oracle_response",
]);

const NVARCHAR_255_COLUMNS = new Set([
  "itm_item_number",
  "effi_old_barcode",
  "cat_department",
  "cat_category",
  "cat_sub_category",
  "effi_brand",
  "itm_inventory_item_status_code",
  "effi_imp_local",
  "upload_batch_id",
]);

const NVARCHAR_500_COLUMNS = new Set([
  "supp_trading_partner_name",
  "image_name",
  "source_file_name",
]);

interface ApiPageResponse {
  success: boolean;
  columns?: string[];
  data?: Record<string, any>[];
  total?: number;
  current_page?: number;
  last_page?: number;
  per_page?: number;
  batches?: { upload_batch_id: string; c: number }[];
}

async function fetchApiPage(page: number, perPage = 500): Promise<ApiPageResponse> {
  const url = `${ORACLE_ITEM_MASTER_API_URL}?page=${page}&per_page=${perPage}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const resp = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`API returned HTTP ${resp.status} for page ${page}`);
    }
    const json = (await resp.json()) as ApiPageResponse;
    if (!json || json.success === false) {
      throw new Error(`API returned unsuccessful response for page ${page}`);
    }
    return json;
  } finally {
    clearTimeout(timeout);
  }
}

function buildBulkTable(rows: Record<string, any>[], syncedAt: Date): sql.Table {
  const table = new sql.Table("oracle_item_master");
  table.create = false;

  for (const col of ORACLE_ITEM_MASTER_COLUMNS) {
    if (col === "id") {
      table.columns.add(col, sql.Int, { nullable: false });
    } else if (INT_COLUMNS.has(col)) {
      table.columns.add(col, sql.Int, { nullable: true });
    } else if (MAX_NVARCHAR_COLUMNS.has(col)) {
      table.columns.add(col, sql.NVarChar(sql.MAX), { nullable: true });
    } else if (NVARCHAR_255_COLUMNS.has(col)) {
      table.columns.add(col, sql.NVarChar(255), { nullable: true });
    } else if (NVARCHAR_500_COLUMNS.has(col)) {
      table.columns.add(col, sql.NVarChar(500), { nullable: true });
    } else {
      table.columns.add(col, sql.NVarChar(1000), { nullable: true });
    }
  }
  table.columns.add("synced_at", sql.DateTime2, { nullable: false });

  for (const row of rows) {
    const values = ORACLE_ITEM_MASTER_COLUMNS.map((col) => {
      const val = row[col];
      if (val === null || val === undefined || val === "") return null;
      if (INT_COLUMNS.has(col)) {
        const num = Number(val);
        return Number.isFinite(num) ? Math.trunc(num) : null;
      }
      return String(val);
    });
    values.push(syncedAt as any);
    table.rows.add(...values);
  }

  return table;
}

export interface SyncOracleItemMasterResult {
  success: boolean;
  message: string;
  totalSyncedRows: number;
  totalPages: number;
  durationMs: number;
  syncedAt: string;
}

/**
 * Fetches all pages from the Market99 Oracle Item Master API and replaces
 * the local `oracle_item_master` table using SQL Server native TDS bulk insert.
 */
export async function syncOracleItemMasterToDb(): Promise<SyncOracleItemMasterResult> {
  if (isSyncInProgress) {
    throw new Error("Oracle Item Master sync is already in progress.");
  }

  const startMs = Date.now();
  isSyncInProgress = true;

  try {
    const perPage = 500;
    const firstPage = await fetchApiPage(1, perPage);
    const lastPage = Math.max(1, Number(firstPage.last_page) || 1);
    const allRows: Record<string, any>[] = [...(firstPage.data || [])];

    if (lastPage > 1) {
      const remainingPages = Array.from({ length: lastPage - 1 }, (_, i) => i + 2);
      const concurrency = 5;

      for (let i = 0; i < remainingPages.length; i += concurrency) {
        const chunk = remainingPages.slice(i, i + concurrency);
        const results = await Promise.all(
          chunk.map((pageNum) => fetchApiPage(pageNum, perPage))
        );
        for (const r of results) {
          if (Array.isArray(r.data)) {
            allRows.push(...r.data);
          }
        }
      }
    }

    // Deduplicate by primary key `id`
    const dedupedMap = new Map<number, Record<string, any>>();
    for (const row of allRows) {
      const idNum = Number(row?.id);
      if (Number.isFinite(idNum) && idNum > 0) {
        dedupedMap.set(idNum, row);
      }
    }
    const uniqueRows = Array.from(dedupedMap.values());
    const syncedAtDate = new Date();

    await syncMutex.runExclusive(async () => {
      const pool = new sql.ConnectionPool(buildMssqlConfig());
      try {
        await pool.connect();
        const tx = new sql.Transaction(pool);
        await tx.begin();
        try {
          await new sql.Request(tx).query("TRUNCATE TABLE oracle_item_master;");
          const bulkChunkSize = 5000;
          for (let i = 0; i < uniqueRows.length; i += bulkChunkSize) {
            const slice = uniqueRows.slice(i, i + bulkChunkSize);
            const table = buildBulkTable(slice, syncedAtDate);
            await new sql.Request(tx).bulk(table);
          }
          await tx.commit();
        } catch (err) {
          await tx.rollback().catch(() => {});
          throw err;
        }
      } finally {
        await pool.close().catch(() => {});
      }
    });

    const durationMs = Date.now() - startMs;
    const syncedAt = syncedAtDate.toISOString();

    invalidateOracleItemMasterMetaCache();

    await prisma.syncLog
      .create({
        data: {
          syncType: "ORACLE_ITEM_MASTER",
          message: `Synced ${uniqueRows.length} Oracle Item Master records (${lastPage} pages) in ${durationMs}ms`,
        },
      })
      .catch(() => {});

    return {
      success: true,
      message: `Successfully synced ${uniqueRows.length.toLocaleString()} records from Oracle Item Master API.`,
      totalSyncedRows: uniqueRows.length,
      totalPages: lastPage,
      durationMs,
      syncedAt,
    };
  } finally {
    isSyncInProgress = false;
  }
}

export async function getOracleItemMasterDbStatus() {
  const [totalRecords, latestRow, latestLog] = await Promise.all([
    prisma.oracleItemMaster.count(),
    prisma.oracleItemMaster.findFirst({
      orderBy: { syncedAt: "desc" },
      select: { syncedAt: true, uploadBatchId: true },
    }),
    prisma.syncLog.findFirst({
      where: { syncType: "ORACLE_ITEM_MASTER" },
      orderBy: { createdAt: "desc" },
      select: { message: true, createdAt: true },
    }),
  ]);

  return {
    totalRecords,
    lastSyncedAt: latestRow?.syncedAt || latestLog?.createdAt || null,
    uploadBatchId: latestRow?.uploadBatchId || null,
    lastSyncMessage: latestLog?.message || null,
    isSyncing: isSyncInProgress,
  };
}
