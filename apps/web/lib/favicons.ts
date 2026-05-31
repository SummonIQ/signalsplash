'use client';

export const FAVICON_CACHE_KEY = 'signalsplash.project-favicons.v2';
export const FAVICON_REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const NEGATIVE_TTL_MS = 60 * 60 * 1000;

export type FaviconCacheEntry = { dataUrl: string; fetchedAt: number };
export type FaviconCache = Record<string, FaviconCacheEntry>;

const inFlight = new Map<string, Promise<FaviconCacheEntry>>();
const subscribers = new Set<(cache: FaviconCache) => void>();

export function readFaviconCache(): FaviconCache {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(FAVICON_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as FaviconCache;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeFaviconCache(cache: FaviconCache) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FAVICON_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // localStorage may be unavailable (private mode, quota); ignore.
  }
  for (const fn of subscribers) fn(cache);
}

function setEntry(domain: string, entry: FaviconCacheEntry) {
  const cache = readFaviconCache();
  cache[domain] = entry;
  writeFaviconCache(cache);
}

function isFresh(entry: FaviconCacheEntry | undefined): entry is FaviconCacheEntry {
  if (!entry) return false;
  const ttl = entry.dataUrl ? FAVICON_REFRESH_TTL_MS : NEGATIVE_TTL_MS;
  return Date.now() - entry.fetchedAt < ttl;
}

export function getCachedFavicon(domain: string): FaviconCacheEntry | null {
  const entry = readFaviconCache()[domain];
  return isFresh(entry) ? entry : null;
}

export function ensureFavicon(domain: string): Promise<FaviconCacheEntry> {
  const cached = getCachedFavicon(domain);
  if (cached) return Promise.resolve(cached);

  const existing = inFlight.get(domain);
  if (existing) return existing;

  const promise = (async () => {
    const now = Date.now();
    let entry: FaviconCacheEntry;
    try {
      const response = await fetch(`/api/project-favicon?domain=${encodeURIComponent(domain)}`);
      if (!response.ok) {
        entry = { dataUrl: '', fetchedAt: now };
      } else {
        const data = await response.json();
        entry = {
          dataUrl: typeof data?.dataUrl === 'string' ? data.dataUrl : '',
          fetchedAt: typeof data?.fetchedAt === 'number' ? data.fetchedAt : now,
        };
      }
    } catch {
      entry = { dataUrl: '', fetchedAt: now };
    } finally {
      inFlight.delete(domain);
    }
    setEntry(domain, entry);
    return entry;
  })();

  inFlight.set(domain, promise);
  return promise;
}

export async function ensureFavicons(domains: Iterable<string>): Promise<FaviconCache> {
  const unique = Array.from(new Set([...domains].filter(Boolean)));
  await Promise.all(unique.map((domain) => ensureFavicon(domain)));
  return readFaviconCache();
}

export function subscribeFaviconCache(callback: (cache: FaviconCache) => void): () => void {
  subscribers.add(callback);
  return () => {
    subscribers.delete(callback);
  };
}
