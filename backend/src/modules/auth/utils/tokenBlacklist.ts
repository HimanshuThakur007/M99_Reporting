// In-memory revoked token store keyed by JWT string -> expiration timestamp (ms)
const revokedTokens = new Map<string, number>();

export function revokeToken(token: string, expSeconds?: number) {
  const expiresAtMs = expSeconds ? expSeconds * 1000 : Date.now() + 24 * 60 * 60 * 1000;
  revokedTokens.set(token, expiresAtMs);

  // Prune expired entries opportunistically
  const now = Date.now();
  for (const [key, exp] of revokedTokens.entries()) {
    if (exp <= now) {
      revokedTokens.delete(key);
    }
  }
}

export function isTokenRevoked(token: string): boolean {
  const exp = revokedTokens.get(token);
  if (!exp) return false;
  if (exp <= Date.now()) {
    revokedTokens.delete(token);
    return false;
  }
  return true;
}
