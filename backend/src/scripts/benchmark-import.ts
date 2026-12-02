import { importStockFromExcel, syncStockFromFtp } from "../modules/stock/services/stock.service";
import prisma from "../database/prisma";
import * as ftp from "basic-ftp";
import path from "path";
import fs from "fs";
import { env } from "../config/env";

async function main() {
  console.log("Connecting to FTP to find the latest xlsx file...");
  const client = new ftp.Client();
  await client.access({
    host: env.FTP_HOST,
    user: env.FTP_USER,
    password: env.FTP_PASS,
    secure: false,
  });

  const fileList = await client.list();
  const filePattern = /^WH_Stk_Bin(\d{8})_(\d{6})\.xlsx$/i;
  const matchingFiles = fileList
    .filter((f) => f.isFile && filePattern.test(f.name))
    .map((f) => {
      const match = f.name.match(filePattern)!;
      return {
        name: f.name,
        key: `${match[1]}_${match[2]}`,
        ext: "xlsx",
      };
    });

  if (matchingFiles.length === 0) {
    console.log("No matching files found.");
    client.close();
    return;
  }

  matchingFiles.sort((a, b) => b.key.localeCompare(a.key));
  const latestFile = matchingFiles[0];
  console.log(`Latest file on FTP: ${latestFile.name}`);

  const uploadsDir = path.resolve("uploads");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  const localTempPath = path.join(uploadsDir, latestFile.name);
  console.log(`Downloading ${latestFile.name} to ${localTempPath}...`);
  await client.downloadTo(localTempPath, latestFile.name);
  client.close();
  console.log("Download complete. Measuring import duration...");

  const start = Date.now();
  // Call importStockFromExcel but with clearOld = false so we do not delete DB data
  const result = await importStockFromExcel(localTempPath, false);
  const duration = (Date.now() - start) / 1000;
  console.log(`Import finished. Result:`, result);
  console.log(`Time taken: ${duration.toFixed(2)} seconds`);

  // Clean up
  if (fs.existsSync(localTempPath)) {
    fs.unlinkSync(localTempPath);
  }
}

main().catch(console.error);
