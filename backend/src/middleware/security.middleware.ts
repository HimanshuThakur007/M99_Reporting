import type { Request, Response, NextFunction } from "express";
import zlib from "zlib";
import prisma from "../database/prisma";

const SERVER_BUILD_ID = Date.now().toString(36);

/**
 * Security headers + X-Response-Time observability middleware.
 */
export function securityHeadersMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  const startHr = process.hrtime.bigint();
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-XSS-Protection", "0");
  res.setHeader("X-Server-Build-Id", SERVER_BUILD_ID);
  res.setHeader("Access-Control-Expose-Headers", "X-Server-Build-Id");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.setHeader("Pragma", "no-cache");

  const origEnd = res.end.bind(res);
  res.end = function (...args: any[]) {
    if (!res.headersSent) {
      const elapsedMs = Number(process.hrtime.bigint() - startHr) / 1_000_000;
      res.setHeader("X-Response-Time", `${elapsedMs.toFixed(1)}ms`);
    }
    return origEnd(...args);
  } as any;

  next();
}

/**
 * Lightweight zero-dependency gzip compression for JSON responses > 1 KB.
 * Reduces large 5Cr-table report payloads by 5x-10x over the wire.
 */
export function gzipJsonMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const acceptEncoding = String(req.headers["accept-encoding"] || "");
  if (!acceptEncoding.includes("gzip")) {
    next();
    return;
  }

  const origJson = res.json.bind(res);
  res.json = function (body: any) {
    const jsonStr = JSON.stringify(body);
    if (Buffer.byteLength(jsonStr, "utf8") < 1024 || res.headersSent) {
      return origJson(body);
    }
    zlib.gzip(jsonStr, (err, compressed) => {
      if (err || res.headersSent) {
        origJson(body);
        return;
      }
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Vary", "Accept-Encoding");
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Length", String(compressed.length));
      res.status(res.statusCode || 200).send(compressed);
    });
    return res;
  };

  next();
}

/**
 * In-memory fixed-window rate limiter with automatic stale-key pruning.
 */
export function createRateLimiter(options: { windowMs: number; maxRequests: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    if (hits.size > 5000) {
      for (const [k, v] of hits) {
        if (now > v.resetAt) hits.delete(k);
      }
    }

    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const entry = hits.get(ip);

    if (!entry || now > entry.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    entry.count++;
    if (entry.count > options.maxRequests) {
      res.status(429).json({
        success: false,
        message: "Too many requests. Please slow down and try again shortly.",
      });
      return;
    }

    next();
  };
}

/**
 * Persistent DB-backed fixed-window rate limiter for auth endpoints so limits
 * survive restarts and are shared across multiple server/PM2 instances.
 * Falls back to the in-memory limiter if the DB is temporarily unreachable.
 */
export function createPersistentRateLimiter(options: {
  prefix: string;
  windowMs: number;
  maxRequests: number;
}) {
  const fallbackLimiter = createRateLimiter(options);

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const bucketKey = `${options.prefix}:${ip}`;
    const now = Date.now();
    const nextResetAt = now + options.windowMs;

    try {
      const rows = await prisma.$queryRaw<Array<{ hit_count: number }>>`
        MERGE rate_limit_buckets AS target
        USING (SELECT ${bucketKey} AS bucket_key) AS source
        ON target.bucket_key = source.bucket_key
        WHEN MATCHED AND target.reset_at_ms <= ${now} THEN
          UPDATE SET hit_count = 1, reset_at_ms = ${nextResetAt}
        WHEN MATCHED THEN
          UPDATE SET hit_count = target.hit_count + 1
        WHEN NOT MATCHED THEN
          INSERT (bucket_key, hit_count, reset_at_ms)
          VALUES (${bucketKey}, 1, ${nextResetAt})
        OUTPUT INSERTED.hit_count;
      `;

      const hitCount = Array.isArray(rows) && rows.length > 0 ? Number(rows[0].hit_count) : 1;
      if (hitCount > options.maxRequests) {
        res.status(429).json({
          success: false,
          message: "Too many requests. Please slow down and try again shortly.",
        });
        return;
      }

      next();
    } catch {
      fallbackLimiter(req, res, next);
    }
  };
}
