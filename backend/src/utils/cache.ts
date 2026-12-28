class SummaryCache {
  private cache = new Map<string, { data: any; expiry: number }>();
  private defaultTtl = 15 * 60 * 1000; // 15 minutes cache TTL
  private maxEntries = 500;

  get(key: string): any | null {
    const item = this.cache.get(key);
    if (!item) return null;
    if (Date.now() > item.expiry) {
      this.cache.delete(key);
      return null;
    }
    // Refresh insertion order for LRU behavior
    this.cache.delete(key);
    this.cache.set(key, item);
    return item.data;
  }

  set(key: string, data: any, ttl = this.defaultTtl) {
    const now = Date.now();
    if (this.cache.size >= this.maxEntries) {
      for (const [k, v] of this.cache) {
        if (now > v.expiry) this.cache.delete(k);
      }
      while (this.cache.size >= this.maxEntries) {
        const oldestKey = this.cache.keys().next().value;
        if (oldestKey === undefined) break;
        this.cache.delete(oldestKey);
      }
    }
    this.cache.delete(key);
    this.cache.set(key, { data, expiry: now + ttl });
  }

  clear() {
    this.cache.clear();
    console.log("🧹 In-memory summary cache cleared.");
  }
}

export const summaryCache = new SummaryCache();

let aggSaleDaySummaryReady = false;
export function isAggSaleDaySummaryReady(): boolean {
  return aggSaleDaySummaryReady;
}
export function setAggSaleDaySummaryReady(ready: boolean): void {
  aggSaleDaySummaryReady = ready;
}
