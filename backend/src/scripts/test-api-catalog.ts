import { syncApiCatalogToDb, getApiCatalogFromDb } from "../modules/api-catalog/services/api-catalog.service";

async function main() {
  console.log("🚀 Testing API Catalog sync to MSSQL database...");
  const syncResult = await syncApiCatalogToDb();
  console.log("Sync Result:", syncResult);

  console.log("\n🔍 Testing API Catalog retrieval from MSSQL database...");
  const getResult = await getApiCatalogFromDb();
  console.log(`Retrieved ${getResult.total} APIs from DB.`);
  console.log("Stats:", getResult.stats);
  if (getResult.apis.length > 0) {
    const first = getResult.apis[0];
    console.log("\nFirst API in DB:", {
      module: first.module,
      name: first.name,
      method: first.method,
      endpoint: first.endpoint,
      queryParamsCount: first.queryParams?.length || 0,
      hasPayload: !!first.requestPayload,
      hasExampleResponse: !!first.exampleResponse,
    });
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Test failed:", err);
    process.exit(1);
  });
