import { Router, type Request, type Response } from "express";
import fs from "fs";
import path from "path";

const router = Router();

const WMS_DOWNLOAD_DIR = path.resolve(__dirname, "../../../downloads/wms");

async function findLatestApk(dir: string): Promise<{ filePath: string; fileName: string; size: number } | null> {
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch {
    return null;
  }

  let latest: { filePath: string; fileName: string; size: number; mtimeMs: number } | null = null;

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".apk")) {
      continue;
    }

    const filePath = path.join(dir, entry.name);
    try {
      const stat = await fs.promises.stat(filePath);
      if (!stat.isFile()) continue;
      if (!latest || stat.mtimeMs > latest.mtimeMs) {
        latest = {
          filePath,
          fileName: entry.name,
          size: stat.size,
          mtimeMs: stat.mtimeMs,
        };
      }
    } catch {
      continue;
    }
  }

  return latest ? { filePath: latest.filePath, fileName: latest.fileName, size: latest.size } : null;
}

async function handleWmsApkDownload(req: Request, res: Response): Promise<void> {
  const apk = await findLatestApk(WMS_DOWNLOAD_DIR);
  if (!apk) {
    res.status(404).json({
      success: false,
      message: "No APK file found in downloads/wms",
    });
    return;
  }

  const safeFilename = apk.fileName.replace(/["\\\r\n]/g, "_");
  res.setHeader("Content-Type", "application/vnd.android.package-archive");
  res.setHeader("Content-Disposition", `attachment; filename="${safeFilename}"`);
  res.setHeader("Content-Length", String(apk.size));
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");

  if (req.method === "HEAD") {
    res.status(200).end();
    return;
  }

  const stream = fs.createReadStream(apk.filePath);
  res.on("close", () => {
    if (!stream.destroyed) {
      stream.destroy();
    }
  });
  stream.on("error", () => {
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: "Failed to read WMS APK",
      });
    } else {
      res.end();
    }
  });

  stream.pipe(res);
}

router.get("/wms", handleWmsApkDownload);
router.get("/wms.apk", handleWmsApkDownload);

export default router;
