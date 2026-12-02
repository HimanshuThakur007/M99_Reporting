import * as ftp from "basic-ftp";
import { PassThrough } from "stream";
import prisma from "../../../../database/prisma";
import { env } from "../../../../config/env";
import { clearStockReportData, checkIfStockAlreadyPresentForToday } from "./utils";
import { importStockFromCsvStream } from "./import-csv";
import { importStockFromExcelStream } from "./import-excel";
import {
  markCheckpointInProgress,
  markCheckpointCompleted,
  markCheckpointFailed,
} from "../../../sync/services/sync-checkpoint.service";

function getTodayYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export async function syncStockFromFtp(clearOld = true, force = false) {
  // 1. Guard against duplicate sync on the same day unless force is specified
  if (!force) {
    const existingStock = await checkIfStockAlreadyPresentForToday();
    if (existingStock.hasData) {
      console.log(`✅ Stock data is already present in database (${existingStock.reason}). Skipping duplicate sync.`);

      // Ensure a SUCCESS_FTP_STOCK log exists for today so all status queries know it
      const today = new Date().toDateString();
      const lastSuccessLog = await prisma.syncLog.findFirst({
        where: { syncType: "SUCCESS_FTP_STOCK" },
        orderBy: { createdAt: "desc" },
      });
      if (!lastSuccessLog || new Date(lastSuccessLog.createdAt).toDateString() !== today) {
        await prisma.syncLog.create({
          data: {
            syncType: "SUCCESS_FTP_STOCK",
            message: existingStock.reason || `Stock verified in database (${existingStock.count} records).`,
          },
        });
      }

      return {
        success: true,
        message: existingStock.reason || "Stock data was already synced today. Skipping duplicate sync.",
        alreadySynced: true,
        totalImported: existingStock.count,
      };
    }
  }

  const client = new ftp.Client(300000);
  client.ftp.verbose = false;
  const todayKey = getTodayYmd();

  try {
    await markCheckpointInProgress("stock", todayKey);
    console.log(`📡 Connecting to FTP Server ${env.FTP_HOST}...`);
    await client.access({
      host: env.FTP_HOST,
      user: env.FTP_USER,
      password: env.FTP_PASS,
      secure: false,
    });

    if (client.ftp.socket) {
      client.ftp.socket.setKeepAlive(true, 10000);
    }

    const fileList = await client.list();
    const filePattern = /^ALL_DATA_(\d{8})_(\d{4})\.(xlsx|csv)$/i;
    
    const matchingFiles = fileList
      .filter((f) => f.isFile && filePattern.test(f.name))
      .map((f) => {
        const match = f.name.match(filePattern)!;
        return {
          name: f.name,
          key: `${match[1]}_${match[2]}`, // YYYYMMDD_HHMM
          ext: match[3].toLowerCase(),
        };
      });

    if (matchingFiles.length === 0) {
      throw new Error("No matching stock report files (ALL_DATA_*.xlsx/csv) found on FTP server.");
    }

    // Sort lexicographically descending to get the latest file
    matchingFiles.sort((a, b) => b.key.localeCompare(a.key));
    const latestFile = matchingFiles[0];

    console.log(`📡 FTP: Found latest file: ${latestFile.name}`);

    // Check if this exact file was already imported today
    if (!force) {
      const existingFileLog = await prisma.syncLog.findFirst({
        where: {
          syncType: "SUCCESS_FTP_STOCK",
          message: { contains: latestFile.name },
        },
        orderBy: { createdAt: "desc" },
      });

      if (existingFileLog && existingFileLog.createdAt) {
        const lastSyncDate = new Date(existingFileLog.createdAt).toDateString();
        const today = new Date().toDateString();
        if (lastSyncDate === today) {
          client.close();
          console.log(`✅ FTP file ${latestFile.name} was already synced today. Skipping duplicate sync.`);
          return {
            success: true,
            message: `FTP file ${latestFile.name} was already synced today. Skipping duplicate sync.`,
            fileName: latestFile.name,
            alreadySynced: true,
          };
        }
      }
    }

    // Perform database cleanup BEFORE initiating download stream so DB deletion does NOT block stream backpressure!
    if (clearOld) {
      await clearStockReportData();
    }

    // Stream directly from FTP server in-memory without local files!
    const passThrough = new PassThrough();
    passThrough.on("error", (err) => {
      console.error("⏰ Stream Error during FTP Download/Parse:", err.message);
    });
    
    console.log(`📡 FTP: Starting direct download stream for ${latestFile.name}...`);
    const downloadPromise = client.downloadTo(passThrough, latestFile.name);

    const importPromise = (async () => {
      if (latestFile.ext === "csv") {
        return importStockFromCsvStream(passThrough, false);
      } else {
        return importStockFromExcelStream(passThrough, false);
      }
    })();

    // Await both together to prevent unhandled promise rejections!
    const [result] = await Promise.all([
      importPromise,
      downloadPromise,
    ]);

    console.log(`📡 FTP: Stream complete.`);
    client.close();

    // Log success & mark checkpoint completed
    await markCheckpointCompleted("stock", todayKey, result.totalImported);
    const logMsg = `FTP Synced file ${latestFile.name} successfully, imported ${result.totalImported} rows.`;
    await prisma.syncLog.create({
      data: {
        syncType: "SUCCESS_FTP_STOCK",
        message: logMsg,
      },
    });

    return {
      success: true,
      totalImported: result.totalImported,
      fileName: latestFile.name,
    };
  } catch (error: any) {
    client.close();
    console.error("❌ FTP Sync Failed:", error.message);
    await markCheckpointFailed("stock", todayKey, error.message || "FTP stock sync failed");
    
    await prisma.syncLog.create({
      data: {
        syncType: "ERROR_FTP_STOCK",
        message: error.message || "FTP stock sync failed",
      },
    });
    
    throw error;
  }
}
