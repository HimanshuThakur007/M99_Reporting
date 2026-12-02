import { ensureAllTablesExist } from "../database/init";

async function main() {
  await ensureAllTablesExist();
  console.log("Migration check completed.");
  process.exit(0);
}

main().catch((e) => {
  console.error("Migration error:", e);
  process.exit(1);
});
