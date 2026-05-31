import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/server';

const GOOGLE_FAVICON_URL = 'https://www.google.com/s2/favicons';
const FAVICON_TIMEOUT_MS = 2500;
const FAVICON_REQUEST_HEADERS = {
  Accept: 'image/*',
};

// Process-wide caches. Restarted with the dev server, persisted otherwise.
// 7-day TTL on successful entries; 5-minute negative TTL on misses so we don't
// hammer dead domains every page load.
type FaviconHit = { dataUrl: string; sourceUrl: string; fetchedAt: number };
type FaviconMiss = { error: string; fetchedAt: number };
type FaviconEntry = { kind: 'hit'; value: FaviconHit } | { kind: 'miss'; value: FaviconMiss };

const POSITIVE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const NEGATIVE_TTL_MS = 5 * 60 * 1000;

// Attach to globalThis so the dev server's module reloads don't wipe the cache.
const globalForFavicons = globalThis as unknown as {
  __faviconCache?: Map<string, FaviconEntry>;
  __faviconInflight?: Map<string, Promise<FaviconEntry>>;
};
const cache = (globalForFavicons.__faviconCache ??= new Map<string, FaviconEntry>());
const inflight = (globalForFavicons.__faviconInflight ??= new Map<string, Promise<FaviconEntry>>());

function getCached(domain: string): FaviconEntry | null {
  const entry = cache.get(domain);
  if (!entry) return null;
  const ttl = entry.kind === 'hit' ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS;
  if (Date.now() - entry.value.fetchedAt > ttl) {
    cache.delete(domain);
    return null;
  }
  return entry;
}

function normalizeDomain(value: string) {
  try {
    const withProtocol = value.includes('://') ? value : `https://${value}`;
    const hostname = new URL(withProtocol).hostname.trim().toLowerCase();
    return /^[a-z0-9.-]+$/.test(hostname) ? hostname : null;
  } catch {
    return null;
  }
}

function faviconCandidates(domain: string) {
  return [
    `https://${domain}/favicon.ico`,
    `https://${domain}/favicon.svg`,
    `https://${domain}/icon.svg`,
    `https://${domain}/icon.png`,
    `https://${domain}/apple-touch-icon.png`,
    `${GOOGLE_FAVICON_URL}?domain=${encodeURIComponent(domain)}&sz=64`,
  ];
}

function fallbackContentType(url: string) {
  if (url.endsWith('.svg')) return 'image/svg+xml';
  if (url.endsWith('.png')) return 'image/png';
  return 'image/x-icon';
}

function toDataUrl(contentType: string, bytes: ArrayBuffer) {
  const base64 = Buffer.from(bytes).toString('base64');
  return `data:${contentType};base64,${base64}`;
}

async function fetchIcon(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    headers: FAVICON_REQUEST_HEADERS,
    signal,
  });

  if (!response.ok) throw new Error(`status ${response.status}`);

  const rawContentType = response.headers.get('content-type');
  const contentType = rawContentType?.split(';')[0]?.trim().toLowerCase();
  if (contentType && !contentType.startsWith('image/') && contentType !== 'application/octet-stream') {
    throw new Error(`bad content-type ${contentType}`);
  }

  const bytes = await response.arrayBuffer();
  if (bytes.byteLength === 0) throw new Error('empty body');

  return {
    dataUrl: toDataUrl(rawContentType ?? fallbackContentType(url), bytes),
    sourceUrl: url,
  };
}

async function resolveFavicon(domain: string): Promise<FaviconEntry> {
  const candidates = faviconCandidates(domain);
  // Race all candidates in parallel — first successful wins, abort the rest.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FAVICON_TIMEOUT_MS);
  try {
    const attempts = candidates.map(url =>
      fetchIcon(url, controller.signal).catch(() => null),
    );
    const results = await Promise.all(attempts);
    const winner = results.find((value): value is { dataUrl: string; sourceUrl: string } =>
      value !== null,
    );
    if (winner) {
      controller.abort();
      const entry: FaviconEntry = {
        kind: 'hit',
        value: { ...winner, fetchedAt: Date.now() },
      };
      cache.set(domain, entry);
      return entry;
    }
    const miss: FaviconEntry = {
      kind: 'miss',
      value: { error: `Failed to fetch favicon for ${domain}`, fetchedAt: Date.now() },
    };
    cache.set(domain, miss);
    return miss;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const rawDomain = searchParams.get('domain')?.trim().toLowerCase();
  const domain = rawDomain ? normalizeDomain(rawDomain) : null;

  if (!domain) {
    return NextResponse.json({ error: 'Missing domain' }, { status: 400 });
  }

  // 1. Memory cache
  const cached = getCached(domain);
  if (cached) {
    if (cached.kind === 'hit') {
      return NextResponse.json(
        { domain, dataUrl: cached.value.dataUrl, fetchedAt: cached.value.fetchedAt, sourceUrl: cached.value.sourceUrl, cache: 'hit' },
        { headers: { 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' } },
      );
    }
    return NextResponse.json({ error: cached.value.error, cache: 'miss-cached' }, { status: 502 });
  }

  // 2. In-flight dedupe — concurrent requests for the same domain share one fetch
  let pending = inflight.get(domain);
  if (!pending) {
    pending = resolveFavicon(domain).finally(() => inflight.delete(domain));
    inflight.set(domain, pending);
  }

  try {
    const entry = await pending;
    if (entry.kind === 'hit') {
      return NextResponse.json(
        {
          domain,
          dataUrl: entry.value.dataUrl,
          fetchedAt: entry.value.fetchedAt,
          sourceUrl: entry.value.sourceUrl,
          cache: 'fresh',
        },
        { headers: { 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' } },
      );
    }
    return NextResponse.json({ error: entry.value.error }, { status: 502 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message ?? 'Failed to fetch favicon.' },
      { status: 500 },
    );
  }
}
