import prisma from "../../../database/prisma";
import { summaryCache } from "../../../utils/cache";
import { formatSqlValue } from "../../stock/services/stock/utils";
import { env } from "../../../config/env";
import {
  createAsyncMutex,
  withDbRetry,
  buildSqlInsertBatches,
} from "../../../utils/syncDbHelpers";

const branchesWriteMutex = createAsyncMutex();
const itemsWriteMutex = createAsyncMutex();
const schemesWriteMutex = createAsyncMutex();

export function isAppLicensed(): boolean {
  // Application is licensed by default.
  return true;
}

export async function getLastSyncLog(syncType: string) {
  return prisma.syncLog.findFirst({
    where: { syncType },
    orderBy: { createdAt: "desc" },
  });
}

export async function insertSyncLog(syncType: string, message: string) {
  await prisma.syncLog.create({
    data: {
      syncType,
      message,
    },
  });
}

function parseNumber(val: any): number | null {
  if (
    val === null ||
    val === undefined ||
    val === "null" ||
    val === "" ||
    isNaN(Number(val))
  ) {
    return null;
  }
  return Number(val);
}

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  fallbackUrl?: string,
  maxRetries = 4,
  timeoutMs = 60000,
): Promise<Response> {
  const urlsToTry = [url, fallbackUrl].filter(Boolean) as string[];
  let lastError: any;

  for (const currentUrl of urlsToTry) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort(
          new Error(`Connection/Request timed out after ${timeoutMs / 1000}s`),
        );
      }, timeoutMs);

      try {
        const response = await fetch(currentUrl, {
          ...options,
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            ...(options.headers || {}),
          },
        });
        clearTimeout(timer);

        if (response.status >= 500) {
          throw new Error(
            `Server returned HTTP ${response.status} ${response.statusText}`,
          );
        }

        return response;
      } catch (err: any) {
        clearTimeout(timer);
        lastError = err;
        const causeMsg = err.cause
          ? ` [Cause: ${err.cause.message || err.cause.code || err.cause}]`
          : "";
        console.warn(
          `⚠️ API request attempt ${attempt}/${maxRetries} failed for ${currentUrl}: ${err.message}${causeMsg}`,
        );

        if (attempt < maxRetries) {
          const delay = attempt * 2500;
          console.log(`⏳ Waiting ${delay / 1000}s before retrying request...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }
  }

  throw lastError;
}

export async function syncBranchesData(isManual = false) {
  if (!isAppLicensed()) {
    console.log("⚠️ Application not licensed. Skipping branches sync.");
    return { success: false, message: "Application not licensed." };
  }

  if (!isManual) {
    const lastLog = await getLastSyncLog("SUCCESS_BRANCHES");
    if (lastLog && lastLog.createdAt) {
      const lastSyncDate = new Date(lastLog.createdAt).toDateString();
      const today = new Date().toDateString();

      if (lastSyncDate === today) {
        console.log("✅ Branches already synced today. Skipping auto-sync.");
        return { success: true, message: "Branches already synced today." };
      }
    }
  }

  console.log(`🔄 Starting Branches Sync (API)... [Manual: ${isManual}]`);

  try {
    const externalApiUrl = env.BRANCH_SYNC_API_URL;
    const fallbackUrl = "https://market99.tech/api/branchmaster";
    const payload = {
      access_key: "8c2d7f49-3a1b-4e6c-b72a-5f1a9e2c4d8b",
      branch_code: "",
    };

    const response = await fetchWithRetry(
      externalApiUrl,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      fallbackUrl,
    );

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(
        `API request failed: ${response.status} ${response.statusText}. Body: ${errorBody}`,
      );
    }

    const responseData: any = await response.json();

    let items: any[] = [];
    if (Array.isArray(responseData)) {
      items = responseData;
    } else if (responseData && Array.isArray(responseData.data)) {
      items = responseData.data;
    } else if (responseData && Array.isArray(responseData.items)) {
      items = responseData.items;
    }

    if (!items || items.length === 0) {
      const msg = "No branches data found in API response.";
      console.log(`⚠️ ${msg}`);
      await insertSyncLog("SUCCESS_BRANCHES", msg);
      return { success: true, message: msg };
    }

    // Normalize branch data fields to match prisma schema
    const normalizedBranches = items.map((item: any) => ({
      id: Number(item.id),
      state: item.state || null,
      gstStateCode: item.gstStateCode || null,
      storeGrade: item.storeGrade || null,
      branchCode: Number(item.branchCode),
      branchName: item.branchName || null,
      branchPhoneNumber: item.branch_Phone_Number || null,
      accntName: item.accntName || null,
      accntUserCode: item.accntUserCode || null,
      whStoreCode: item.wh_store_code || null,
      shortName: item.shortName || null,
      taxRegion: item.taxRegion || null,
      gstNumber: item.Gst_Number || null,
      gstDate: item.Gst_date || null,
      city: item.city || null,
      pinCode: item.pinCode ? parseNumber(item.pinCode) : null,
      address: item.Address || null,
      opnDate: item.opnDate || null,
      clsDate: item.clsDate || null,
      grade: item.grade ? parseNumber(item.grade) : null,
      userStatus: item.userStatus || null,
    }));

    // Deduplicate branches by id and branchCode
    const uniqueBranchesMap = new Map<number, any>();
    const uniqueBranchCodes = new Set<number>();
    for (const b of normalizedBranches) {
      if (uniqueBranchesMap.has(b.id) || uniqueBranchCodes.has(b.branchCode)) {
        continue;
      }
      uniqueBranchesMap.set(b.id, b);
      uniqueBranchCodes.add(b.branchCode);
    }
    const finalBranches = Array.from(uniqueBranchesMap.values());

    // Execute atomic delete & insert inside a transaction
    await branchesWriteMutex.runExclusive(() =>
      withDbRetry(
        () =>
          prisma.$transaction(
            async (tx) => {
              await tx.branchMaster.deleteMany({});
              await tx.branchMaster.createMany({
                data: finalBranches,
              });
            },
            {
              timeout: 120000,
              maxWait: 30000,
            },
          ),
        "[BranchesSync]",
      ),
    );

    const msg = `Synced ${finalBranches.length} branches successfully from API.`;
    console.log(`✅ ${msg}`);
    await insertSyncLog("SUCCESS_BRANCHES", msg);
    summaryCache.clear();
    return { success: true, message: msg };
  } catch (error: any) {
    const causeMsg = error.cause
      ? ` [Cause: ${error.cause.message || error.cause.code || error.cause}]`
      : "";
    const fullError = `${error.message}${causeMsg}`;
    console.error("❌ Branches Sync Failed:", fullError);
    await insertSyncLog("ERROR_BRANCHES", fullError);
    return { success: false, message: fullError };
  }
}

export async function syncItemsData(isManual = false) {
  if (!isAppLicensed()) {
    console.log("⚠️ Application not licensed. Skipping items sync.");
    return { success: false, message: "Application not licensed." };
  }

  if (!isManual) {
    const lastLog = await getLastSyncLog("SUCCESS_ITEMS");
    if (lastLog && lastLog.createdAt) {
      const lastSyncDate = new Date(lastLog.createdAt).toDateString();
      const today = new Date().toDateString();

      if (lastSyncDate === today) {
        console.log("✅ Items already synced today. Skipping auto-sync.");
        return { success: true, message: "Items already synced today." };
      }
    }
  }

  console.log(`🔄 Starting Items Sync (API)... [Manual: ${isManual}]`);

  try {
    const externalApiUrl = env.ITEM_SYNC_API_URL;
    const fallbackUrl = "https://www.market99.tech/api/item_master";

    let allItems: any[] = [];
    let hasMore = true;
    let lastId = 0;

    console.log(`🔄 Fetching items from API in batches...`);

    while (hasMore) {
      const payload = {
        access_key: "78f4d7d2-86b2-418e-b78c-482fadc4605e",
        item_code: "",
        last_id: lastId,
      };

      console.log(`🔄 Requesting batch with last_id: ${lastId}`);

      const response = await fetchWithRetry(
        externalApiUrl,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        fallbackUrl,
      );

      if (!response.ok) {
        throw new Error(
          `API request failed: ${response.status} ${response.statusText}`,
        );
      }

      const responseData: any = await response.json();

      let itemsToSync: any[] = [];
      if (Array.isArray(responseData)) {
        itemsToSync = responseData;
      } else if (responseData && Array.isArray(responseData.data)) {
        itemsToSync = responseData.data;
      } else if (responseData && Array.isArray(responseData.items)) {
        itemsToSync = responseData.items;
      }

      console.log(
        `📦 Fetched Items Count from API: ${itemsToSync.length} (has_more: ${responseData.has_more})`,
      );

      if (!itemsToSync || itemsToSync.length === 0) {
        break; // Stop loop if a batch returns empty
      }

      // Filter and normalize the fetched items
      const validBatch = itemsToSync
        .map((item) => {
          const code =
            item.itemCode ||
            item.item_code ||
            item.Item_Code ||
            item.ItemCode ||
            item.ITEM_CODE ||
            item["Item Code"];
          if (!code) return null;
          return { ...item, itemCode: code };
        })
        .filter(Boolean);

      // Normalize fields
      const normalizedItems = validBatch.map((item: any) => ({
        id: Number(item.id),
        itemCodePrefix: item.itemCodePrefix || null,
        itemCode: String(item.itemCode),
        itemName: item.itemName || null,
        oldBarCode: item.oldBarCode || null,
        itemDesc: item.itemDesc || null,
        signageDesc: item.signage_desc || item.signageDesc || null,
        printDesc: item.printDesc || null,
        size: item.size || null,
        packing: item.packing || null,
        innerPacking: item.innerPacking || null,
        cartonPacking: item.cartonPacking || null,
        shadeName: item.shadeName || null,
        shadeCode: item.shadeCode || null,
        supplierName: item.supplierName || null,
        supplierCode: item.supplierCode || null,
        department: item.department || null,
        category: item.category || null,
        subCategory: item.subCategory || null,
        material: item.material || null,
        brand: item.brand || null,
        subClass: item.subClass || null,
        priceRange: item.priceRange || null,
        gstCategory: item.gstCategory || null,
        taxRate: parseNumber(item.taxRate),
        powerPrice: item.powerPrice || null,
        activeInactive: item.activeInactive || null,
        launchMonth: item.launchMonth || null,
        basicRate: parseNumber(item.basicRate),
        purchaseRate: parseNumber(item.purchaseRate),
        saleRate: parseNumber(item.saleRate),
        mrp: parseNumber(item.mrp),
        expImpSur: item.expImpSur || null,
        itemType: item.itemType || null,
        hsnCode: item.hsn_code ? String(item.hsn_code) : null,
        cbm: parseNumber(item.CBM || item.cbm),
        storeFormat: item.STORE_FORMAT || item.storeFormat || null,
        fileName: item.fileName || null,
        newfileName: item.newfileName || null,
        createdOn: item.created_on || item.createdOn || null,
        status: item.status || null,
        status1: parseNumber(item.status_1 || item.status1),
        promoType: item.promo_type || item.promoType || null,
        wmsDept: item.wms_dept || item.wmsDept || null,
        buyPermission: parseNumber(item.buy_permission || item.buyPermission),
        locationPermission: parseNumber(
          item.Location_Permission || item.locationPermission,
        ),
        updatedOn: item.updatedOn || item.updated_on || null,
        updatedBy: parseNumber(item.updatedBy || item.updated_by),
        delTimeByVendor: parseNumber(
          item.Del_Time_By_Vendor || item.delTimeByVendor,
        ),
        grnMakeTime: parseNumber(item.Grn_Make_Time || item.grnMakeTime),
        whStockDays: parseNumber(item.wh_stock_days || item.whStockDays),
      }));

      allItems.push(...normalizedItems);

      // Update pagination controls
      if (responseData.has_more === true) {
        hasMore = true;
        lastId = responseData.next_last_id;
      } else {
        hasMore = false;
      }
    }

    if (allItems.length === 0) {
      const msg = "No items found in API response.";
      console.log(`⚠️ ${msg}`);
      await insertSyncLog("SUCCESS_ITEMS", msg);
      return { success: true, message: msg };
    }

    // Deduplicate items by id and itemCode to avoid primary key/unique constraint errors
    const uniqueItemsMap = new Map<string, any>();
    const uniqueIds = new Set<number>();
    for (const item of allItems) {
      if (uniqueIds.has(item.id) || uniqueItemsMap.has(item.itemCode)) {
        continue;
      }
      uniqueItemsMap.set(item.itemCode, item);
      uniqueIds.add(item.id);
    }
    const finalItems = Array.from(uniqueItemsMap.values());

    console.log(`🔄 Writing ${finalItems.length} items to MSSQL database...`);

    const columns = [
      "id",
      "item_code_prefix",
      "item_code",
      "item_name",
      "old_bar_code",
      "item_desc",
      "signage_desc",
      "print_desc",
      "size",
      "packing",
      "inner_packing",
      "carton_packing",
      "shade_name",
      "shade_code",
      "supplier_name",
      "supplier_code",
      "department",
      "category",
      "sub_category",
      "material",
      "brand",
      "sub_class",
      "price_range",
      "gst_category",
      "tax_rate",
      "power_price",
      "active_inactive",
      "launch_month",
      "basic_rate",
      "purchase_rate",
      "sale_rate",
      "mrp",
      "exp_imp_sur",
      "item_type",
      "hsn_code",
      "cbm",
      "store_format",
      "file_name",
      "newfile_name",
      "created_on",
      "status",
      "status_1",
      "promo_type",
      "wms_dept",
      "buy_permission",
      "location_permission",
      "updated_on",
      "updated_by",
      "del_time_by_vendor",
      "grn_make_time",
      "wh_stock_days",
      "created_at",
      "updated_at",
    ];

    const insertBatches = buildSqlInsertBatches({
      table: "items",
      columns,
      rows: finalItems,
      chunkSize: 1000,
      statementsPerBatch: 2,
      formatRow: (item) => {
        const vals = [
          formatSqlValue(item.id),
          formatSqlValue(item.itemCodePrefix),
          formatSqlValue(item.itemCode),
          formatSqlValue(item.itemName),
          formatSqlValue(item.oldBarCode),
          formatSqlValue(item.itemDesc),
          formatSqlValue(item.signageDesc),
          formatSqlValue(item.printDesc),
          formatSqlValue(item.size),
          formatSqlValue(item.packing),
          formatSqlValue(item.innerPacking),
          formatSqlValue(item.cartonPacking),
          formatSqlValue(item.shadeName),
          formatSqlValue(item.shadeCode),
          formatSqlValue(item.supplierName),
          formatSqlValue(item.supplierCode),
          formatSqlValue(item.department),
          formatSqlValue(item.category),
          formatSqlValue(item.subCategory),
          formatSqlValue(item.material),
          formatSqlValue(item.brand),
          formatSqlValue(item.subClass),
          formatSqlValue(item.priceRange),
          formatSqlValue(item.gstCategory),
          formatSqlValue(item.taxRate),
          formatSqlValue(item.powerPrice),
          formatSqlValue(item.activeInactive),
          formatSqlValue(item.launchMonth),
          formatSqlValue(item.basicRate),
          formatSqlValue(item.purchaseRate),
          formatSqlValue(item.saleRate),
          formatSqlValue(item.mrp),
          formatSqlValue(item.expImpSur),
          formatSqlValue(item.itemType),
          formatSqlValue(item.hsnCode),
          formatSqlValue(item.cbm),
          formatSqlValue(item.storeFormat),
          formatSqlValue(item.fileName),
          formatSqlValue(item.newfileName),
          formatSqlValue(item.createdOn),
          formatSqlValue(item.status),
          formatSqlValue(item.status1),
          formatSqlValue(item.promoType),
          formatSqlValue(item.wmsDept),
          formatSqlValue(item.buyPermission),
          formatSqlValue(item.locationPermission),
          formatSqlValue(item.updatedOn),
          formatSqlValue(item.updatedBy),
          formatSqlValue(item.delTimeByVendor),
          formatSqlValue(item.grnMakeTime),
          formatSqlValue(item.whStockDays),
          "CURRENT_TIMESTAMP",
          "CURRENT_TIMESTAMP",
        ];
        return `(${vals.join(",")})`;
      },
    });

    // Perform atomic transaction: delete old and bulk insert in batched round-trips
    await itemsWriteMutex.runExclusive(() =>
      withDbRetry(
        () =>
          prisma.$transaction(
            async (tx) => {
              await tx.$executeRawUnsafe(`DELETE FROM items`);

              for (const batchSql of insertBatches) {
                await tx.$executeRawUnsafe(batchSql);
              }
            },
            {
              timeout: 600000,
              maxWait: 60000,
            },
          ),
        "[ItemsSync]",
      ),
    );

    const msg = `Synced ${finalItems.length} items successfully from API.`;
    console.log(`✅ ${msg}`);
    await insertSyncLog("SUCCESS_ITEMS", msg);
    summaryCache.clear();
    return { success: true, message: msg };
  } catch (error: any) {
    const causeMsg = error.cause
      ? ` [Cause: ${error.cause.message || error.cause.code || error.cause}]`
      : "";
    const fullError = `${error.message}${causeMsg}`;
    console.error("❌ Items Sync Failed:", fullError);
    await insertSyncLog("ERROR_ITEMS", fullError);
    return { success: false, message: fullError };
  }
}

export async function syncSchemesData(isManual = false) {
  if (!isAppLicensed()) {
    console.log("⚠️ Application not licensed. Skipping schemes sync.");
    return { success: false, message: "Application not licensed." };
  }

  if (!isManual) {
    const lastLog = await getLastSyncLog("SUCCESS_SCHEMES");
    if (lastLog && lastLog.createdAt) {
      const lastSyncDate = new Date(lastLog.createdAt).toDateString();
      const today = new Date().toDateString();

      if (lastSyncDate === today) {
        console.log("✅ Schemes already synced today. Skipping auto-sync.");
        return { success: true, message: "Schemes already synced today." };
      }
    }
  }

  console.log(`🔄 Starting Schemes Sync (API)... [Manual: ${isManual}]`);

  try {
    const externalApiUrl = env.SCHEME_SYNC_API_URL;
    const fallbackUrl = "https://market99.tech/api/reg_offer";
    const payload = {
      access_key: "78f4d7d2-86b2-418e-b78c-482fadc4605e",
      branch_code: "",
    };

    const response = await fetchWithRetry(
      externalApiUrl,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      fallbackUrl,
    );

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(
        `API request failed: ${response.status} ${response.statusText}. Body: ${errorBody}`,
      );
    }

    const responseData: any = await response.json();

    let items: any[] = [];
    if (Array.isArray(responseData)) {
      items = responseData;
    } else if (responseData && Array.isArray(responseData.data)) {
      items = responseData.data;
    } else if (responseData && Array.isArray(responseData.items)) {
      items = responseData.items;
    }

    if (!items || items.length === 0) {
      const msg = "No schemes data found in API response.";
      console.log(`⚠️ ${msg}`);
      await insertSyncLog("SUCCESS_SCHEMES", msg);
      return { success: true, message: msg };
    }

    const normalizedSchemes = items
      .map((item: any) => ({
        schmType: item.schm_type != null && item.schm_type !== "" ? String(item.schm_type) : null,
        schmCampNm: item.schm_camp_nm != null && item.schm_camp_nm !== "" ? String(item.schm_camp_nm) : null,
        schmCampGrp: item.schm_camp_grp != null && item.schm_camp_grp !== "" ? String(item.schm_camp_grp) : null,
        groupName: item.group_name != null && item.group_name !== "" ? String(item.group_name) : null,
        itmCode: item.itm_code != null ? String(item.itm_code).trim() : "",
        startDate: item.start_date != null && item.start_date !== "" ? String(item.start_date) : null,
        startDay: item.start_day != null && item.start_day !== "" ? String(item.start_day) : null,
        endDate: item.end_date != null && item.end_date !== "" ? String(item.end_date) : null,
        endDay: item.end_day != null && item.end_day !== "" ? String(item.end_day) : null,
        offerType: parseNumber(item.offerType),
        branchCode: parseNumber(item.branch_code),
        regStatus: item.regStatus != null && item.regStatus !== "" ? String(item.regStatus) : null,
        createdOn: item.createdOn != null && item.createdOn !== "" ? String(item.createdOn) : null,
        updatedOn: item.updatedOn != null && item.updatedOn !== "" ? String(item.updatedOn) : null,
      }))
      .filter((s) => s.itmCode.length > 0);

    // Chunk inserts to stay well below SQL Server's 2100 parameter limit
    const CHUNK_SIZE = 100;
    await schemesWriteMutex.runExclusive(() =>
      withDbRetry(
        () =>
          prisma.$transaction(
            async (tx) => {
              await tx.schemeMaster.deleteMany({});
              for (let i = 0; i < normalizedSchemes.length; i += CHUNK_SIZE) {
                const chunk = normalizedSchemes.slice(i, i + CHUNK_SIZE);
                await tx.schemeMaster.createMany({
                  data: chunk,
                });
              }
            },
            {
              timeout: 300000,
              maxWait: 30000,
            },
          ),
        "[SchemesSync]",
      ),
    );

    const msg = `Synced ${normalizedSchemes.length} schemes successfully from API.`;
    console.log(`✅ ${msg}`);
    await insertSyncLog("SUCCESS_SCHEMES", msg);
    summaryCache.clear();
    return { success: true, message: msg };
  } catch (error: any) {
    const causeMsg = error.cause
      ? ` [Cause: ${error.cause.message || error.cause.code || error.cause}]`
      : "";
    const fullError = `${error.message}${causeMsg}`;
    console.error("❌ Schemes Sync Failed:", fullError);
    await insertSyncLog("ERROR_SCHEMES", fullError);
    return { success: false, message: fullError };
  }
}
