/**
 * Utility for fetching, caching, and embedding images into ExcelJS workbooks
 */
import type ExcelJS from "exceljs";

export interface ImageResult {
  base64: string;
  extension: "png" | "jpeg";
}

// In-memory cache to prevent re-fetching the same URL multiple times during export
const imageCache = new Map<string, ImageResult | null>();

/**
 * Generates a clean canvas-based badge thumbnail if image is missing or network fails
 */
export function generateFallbackThumbnail(
  itemName: string,
  deptName?: string
): ImageResult | null {
  if (typeof document === "undefined") return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 90;
    canvas.height = 90;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Background Card
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, 90, 90);

    // Subtle border
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, 89, 89);

    // Soft circle
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.arc(45, 38, 24, 0, Math.PI * 2);
    ctx.fill();

    // Centered Initials
    ctx.fillStyle = "#1e3a8a";
    ctx.font = "bold 18px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const initials =
      (itemName || "SKU")
        .trim()
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase() || "SK";
    ctx.fillText(initials, 45, 38);

    // Bottom department text
    ctx.fillStyle = "#64748b";
    ctx.font = "bold 9px Arial, sans-serif";
    ctx.fillText((deptName || "ITEM").slice(0, 12).toUpperCase(), 45, 74);

    const dataUrl = canvas.toDataURL("image/png");
    const commaIndex = dataUrl.indexOf(",");
    return {
      base64: dataUrl.substring(commaIndex + 1),
      extension: "png",
    };
  } catch {
    return null;
  }
}

/**
 * Fetches an image URL and converts to base64, with caching and fallback
 */
export async function fetchImageForExcel(
  url?: string,
  itemName?: string,
  deptName?: string
): Promise<ImageResult | null> {
  const cleanUrl = (url || "").trim();

  if (!cleanUrl) {
    return generateFallbackThumbnail(itemName || "ITEM", deptName);
  }

  if (imageCache.has(cleanUrl)) {
    return imageCache.get(cleanUrl)!;
  }

  // 1. If it's already a Data URI
  if (cleanUrl.startsWith("data:image/")) {
    const match = cleanUrl.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/i);
    if (match) {
      const ext = match[1].toLowerCase() === "png" ? "png" : "jpeg";
      const result: ImageResult = { base64: match[2], extension: ext };
      imageCache.set(cleanUrl, result);
      return result;
    }
    const commaIdx = cleanUrl.indexOf(",");
    if (commaIdx !== -1) {
      const ext = cleanUrl.toLowerCase().includes("png") ? "png" : "jpeg";
      const result: ImageResult = {
        base64: cleanUrl.substring(commaIdx + 1),
        extension: ext,
      };
      imageCache.set(cleanUrl, result);
      return result;
    }
  }

  // 2. Fetch from network
  if (typeof window !== "undefined" && typeof fetch !== "undefined") {
    try {
      const response = await fetch(cleanUrl, { mode: "cors" });
      if (response.ok) {
        const blob = await response.blob();
        const extension: "png" | "jpeg" = blob.type.includes("png")
          ? "png"
          : "jpeg";
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const res = (reader.result as string) || "";
            const commaIdx = res.indexOf(",");
            resolve(commaIdx !== -1 ? res.substring(commaIdx + 1) : res);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (base64) {
          const result: ImageResult = { base64, extension };
          imageCache.set(cleanUrl, result);
          return result;
        }
      }
    } catch {
      // CORS or network failure: fallback to Image + Canvas below
    }

    // 3. Fallback: Image object + Canvas
    try {
      const canvasResult = await new Promise<ImageResult | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = img.naturalWidth || 90;
            canvas.height = img.naturalHeight || 90;
            const ctx = canvas.getContext("2d");
            if (!ctx) return resolve(null);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL("image/png");
            const commaIdx = dataUrl.indexOf(",");
            resolve({
              base64: dataUrl.substring(commaIdx + 1),
              extension: "png",
            });
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = cleanUrl;
      });
      if (canvasResult) {
        imageCache.set(cleanUrl, canvasResult);
        return canvasResult;
      }
    } catch {
      // ignore
    }
  }

  // 4. Fallback badge
  const fallback = generateFallbackThumbnail(itemName || "ITEM", deptName);
  if (fallback) {
    imageCache.set(cleanUrl, fallback);
  }
  return fallback;
}

/**
 * Embeds an image into an ExcelJS worksheet at the given cell coordinates
 */
export async function embedImageInCell(
  workbook: ExcelJS.Workbook,
  worksheet: ExcelJS.Worksheet,
  options: {
    colIndex: number; // 0-based column index (e.g. 2 for column C)
    rowIndex: number; // 0-based row index (e.g. dataRow.number - 1)
    imageUrl?: string;
    itemName?: string;
    deptName?: string;
    width?: number; // image width in px, default 44
    height?: number; // image height in px, default 44
  }
): Promise<boolean> {
  const {
    colIndex,
    rowIndex,
    imageUrl,
    itemName,
    deptName,
    width = 44,
    height = 44,
  } = options;

  const imageResult = await fetchImageForExcel(imageUrl, itemName, deptName);
  if (!imageResult || !imageResult.base64) return false;

  try {
    const imageId = workbook.addImage({
      base64: imageResult.base64,
      extension: imageResult.extension,
    });

    worksheet.addImage(imageId, {
      tl: { col: colIndex + 0.12, row: rowIndex + 0.08 },
      ext: { width, height },
      editAs: "oneCell",
    });
    return true;
  } catch (error) {
    console.warn("Failed to embed image in Excel:", error);
    return false;
  }
}
