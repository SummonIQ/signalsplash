// In-memory IP cache — avoids repeat calls for the same IP within a process lifetime.
// TTL: 24h. Max 2000 entries (LRU eviction via insertion order).

interface IpInfo {
  postal?: string;
  isp?: string;
  timezone?: string;
  city?: string;
  region?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
}

const CACHE_TTL = 24 * 60 * 60 * 1000;
const CACHE_MAX = 2000;

const cache = new Map<string, { data: IpInfo; expiresAt: number }>();

function evictIfFull() {
  if (cache.size >= CACHE_MAX) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
}

export async function lookupIp(ip: string): Promise<IpInfo> {
  // Skip private/loopback addresses
  if (!ip || ip === '::1' || ip.startsWith('127.') || ip.startsWith('192.168.') || ip.startsWith('10.')) {
    return {};
  }

  const cached = cache.get(ip);
  if (cached && cached.expiresAt > Date.now()) return cached.data;

  try {
    const token = process.env.IPINFO_TOKEN;
    const url = token
      ? `https://ipinfo.io/${ip}/json?token=${token}`
      : `https://ipinfo.io/${ip}/json`;

    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return {};

    const json = await res.json() as {
      city?: string;
      region?: string;
      country?: string;
      loc?: string;
      org?: string;
      postal?: string;
      timezone?: string;
    };

    const [latitude, longitude] = json.loc?.split(',').map(Number) ?? [];

    const data: IpInfo = {
      city: json.city,
      region: json.region,
      country: json.country,
      postal: json.postal,
      // org format is "AS15169 Google LLC" — strip the ASN prefix
      isp: json.org?.replace(/^AS\d+\s+/, ''),
      timezone: json.timezone,
      latitude: isNaN(latitude) ? undefined : latitude,
      longitude: isNaN(longitude) ? undefined : longitude,
    };

    evictIfFull();
    cache.set(ip, { data, expiresAt: Date.now() + CACHE_TTL });
    return data;
  } catch {
    return {};
  }
}
