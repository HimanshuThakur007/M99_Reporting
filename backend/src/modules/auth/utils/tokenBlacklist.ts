import crypto from "crypto";
import prisma from "../../../database/prisma";

// In-memory fast-path cache keyed by SHA-256 token hash -> expiration timestamp (ms)
const revokedTokenCache = new Map<string, number>();

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function pruneCache(now: number): void {
  for (const [key, exp] of revokedTokenCache.entries()) {
    if (exp <= now) {
      revokedTokenCache.delete(key);
    }
  }
}

export async function revokeToken(token: string, expSeconds?: number): Promise<void> {
  const expiresAtMs = expSeconds ? expSeconds * 1000 : Date.now() + 24 * 60 * 60 * 1000;
  const tokenHash = hashToken(token);
  revokedTokenCache.set(tokenHash, expiresAtMs);
  pruneCache(Date.now());

  try {
    const expiresAt = new Date(expiresAtMs);
    await prisma.$executeRaw`
      IF NOT EXISTS (SELECT 1 FROM revoked_tokens WHERE token_hash = ${tokenHash})
      BEGIN
        INSERT INTO revoked_tokens (token_hash, expires_at) VALUES (${tokenHash}, ${expiresAt});
      END
      DELETE FROM revoked_tokens WHERE expires_at <= CURRENT_TIMESTAMP;
    `;
  } catch (err: any) {
    console.warn("[TokenBlacklist] DB persist warning:", err?.message || err);
  }
}

export async function isTokenRevoked(token: string): Promise<boolean> {
  const tokenHash = hashToken(token);
  const now = Date.now();

  const cachedExp = revokedTokenCache.get(tokenHash);
  if (cachedExp !== undefined) {
    if (cachedExp <= now) {
      revokedTokenCache.delete(tokenHash);
      return false;
    }
    return true;
  }

  try {
    const rows = await prisma.$queryRaw<Array<{ expires_at: Date }>>`
      SELECT TOP 1 expires_at
      FROM revoked_tokens
      WHERE token_hash = ${tokenHash} AND expires_at > CURRENT_TIMESTAMP
    `;
    if (Array.isArray(rows) && rows.length > 0) {
      const expMs = new Date(rows[0].expires_at).getTime();
      revokedTokenCache.set(tokenHash, expMs);
      return true;
    }
  } catch {
    // Fall back to in-memory cache if DB table is not yet initialized
  }

  return false;
}
