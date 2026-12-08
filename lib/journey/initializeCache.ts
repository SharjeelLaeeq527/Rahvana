const serverCache = new Map<string, { data: unknown; cachedAt: number }>();
const CACHE_TTL_MS = 30_000;

export function buildInitializeCacheKey(
  userId: string,
  journeyType: string,
  journeyDbId?: string | null
): string {
  return `${userId}_${journeyType}_${journeyDbId || ""}`;
}

export function getInitializeCache(key: string): unknown | null {
  const entry = serverCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt >= CACHE_TTL_MS) {
    serverCache.delete(key);
    return null;
  }
  return entry.data;
}

export function setInitializeCache(key: string, data: unknown): void {
  serverCache.set(key, { data, cachedAt: Date.now() });
}

export function invalidateInitializeCacheForUser(
  userId: string,
  journeyKey?: string
): void {
  const prefix = journeyKey ? `${userId}_${journeyKey}_` : `${userId}_`;
  for (const key of serverCache.keys()) {
    if (key.startsWith(prefix)) {
      serverCache.delete(key);
    }
  }
}
