import { prisma } from '@/lib/db/prisma';

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_SEARCH_CONSOLE_BASE = 'https://www.googleapis.com/webmasters/v3';
const GOOGLE_SITE_VERIFICATION_BASE = 'https://www.googleapis.com/siteVerification/v1';
export const GOOGLE_SEARCH_CONSOLE_SCOPE = 'https://www.googleapis.com/auth/webmasters';
export const GOOGLE_SEARCH_CONSOLE_READONLY_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
export const GOOGLE_SITE_VERIFICATION_SCOPE = 'https://www.googleapis.com/auth/siteverification';

export type SearchConsoleSite = { siteUrl: string; permissionLevel: string };
export type SiteVerificationResource = {
  id: string;
  site: {
    identifier: string;
    type: 'SITE' | 'INET_DOMAIN';
  };
};

export function getOAuthUrl(redirectUri: string, state?: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: `${GOOGLE_SEARCH_CONSOLE_SCOPE} ${GOOGLE_SITE_VERIFICATION_SCOPE}`,
    access_type: 'offline',
    prompt: 'consent',
    ...(state ? { state } : {}),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function exchangeCodeForTokens(code: string, redirectUri: string) {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  if (!res.ok) throw new Error(`Token exchange failed: ${await res.text()}`);
  return res.json() as Promise<{
    access_token: string;
    refresh_token: string;
    expires_in: number;
    scope: string;
    token_type: string;
  }>;
}

async function refreshAccessToken(refreshToken: string): Promise<{ access_token: string; expires_in: number }> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      grant_type: 'refresh_token',
    }),
  });
  if (!res.ok) throw new Error(`Token refresh failed: ${await res.text()}`);
  return res.json();
}

export async function getValidAccessToken(userId: string): Promise<string> {
  const token = await prisma.googleSearchConsoleToken.findUnique({ where: { userId } });
  if (!token) throw new Error('No Google Search Console token found. Please connect your account.');

  if (token.expiresAt > new Date(Date.now() + 60_000)) {
    return token.accessToken;
  }

  const refreshed = await refreshAccessToken(token.refreshToken);
  const expiresAt = new Date(Date.now() + refreshed.expires_in * 1000);
  await prisma.googleSearchConsoleToken.update({
    where: { userId },
    data: { accessToken: refreshed.access_token, expiresAt },
  });
  return refreshed.access_token;
}

export async function listSites(accessToken: string): Promise<SearchConsoleSite[]> {
  const res = await fetch(`${GOOGLE_SEARCH_CONSOLE_BASE}/sites`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Failed to list sites: ${await res.text()}`);
  const data = await res.json();
  return data.siteEntry ?? [];
}

export async function addSite(accessToken: string, siteUrl: string): Promise<void> {
  const res = await fetch(`${GOOGLE_SEARCH_CONSOLE_BASE}/sites/${encodeURIComponent(siteUrl)}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    throw new Error(`Failed to add site: ${await res.text()}`);
  }
}

export async function deleteSite(accessToken: string, siteUrl: string): Promise<void> {
  const res = await fetch(`${GOOGLE_SEARCH_CONSOLE_BASE}/sites/${encodeURIComponent(siteUrl)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    throw new Error(`Failed to delete site: ${await res.text()}`);
  }
}

export async function listVerifiedResources(accessToken: string): Promise<SiteVerificationResource[]> {
  const res = await fetch(`${GOOGLE_SITE_VERIFICATION_BASE}/webResource`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Failed to list verified resources: ${await res.text()}`);
  const data = await res.json();
  return data.items ?? [];
}

export async function getDnsTxtVerificationToken(accessToken: string, domain: string): Promise<string> {
  const normalizedDomain = domain.replace(/^https?:\/\//, '').replace(/\/+$/, '').trim().toLowerCase();
  const res = await fetch(`${GOOGLE_SITE_VERIFICATION_BASE}/token`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      site: {
        type: 'INET_DOMAIN',
        identifier: normalizedDomain,
      },
      verificationMethod: 'DNS_TXT',
    }),
  });
  if (!res.ok) throw new Error(`Failed to get verification token: ${await res.text()}`);
  const data = await res.json();
  return data.token;
}

export async function verifyDomainOwnership(accessToken: string, domain: string): Promise<void> {
  const normalizedDomain = domain.replace(/^https?:\/\//, '').replace(/\/+$/, '').trim().toLowerCase();
  const res = await fetch(`${GOOGLE_SITE_VERIFICATION_BASE}/webResource?verificationMethod=DNS_TXT`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      site: {
        type: 'INET_DOMAIN',
        identifier: normalizedDomain,
      },
    }),
  });
  if (!res.ok) throw new Error(`Failed to verify ownership: ${await res.text()}`);
}

export function buildSiteCandidates(domain: string): string[] {
  const normalizedDomain = domain.replace(/^https?:\/\//, '').replace(/\/+$/, '').trim().toLowerCase();
  if (!normalizedDomain) return [];

  const candidates = [
    `sc-domain:${normalizedDomain}`,
    `https://${normalizedDomain}/`,
    `http://${normalizedDomain}/`,
  ];

  if (!normalizedDomain.startsWith('www.')) {
    candidates.push(`https://www.${normalizedDomain}/`, `http://www.${normalizedDomain}/`);
  }

  return candidates;
}

export function findIntegratedSite(
  domain: string,
  sites: SearchConsoleSite[],
): SearchConsoleSite | null {
  const candidates = new Set(buildSiteCandidates(domain));
  return sites.find((site) => candidates.has(site.siteUrl)) ?? null;
}

export function findVerifiedResource(
  domain: string,
  resources: SiteVerificationResource[],
): SiteVerificationResource | null {
  const normalizedDomain = domain.replace(/^https?:\/\//, '').replace(/\/+$/, '').trim().toLowerCase();
  return resources.find((resource) => {
    if (resource.site.type === 'INET_DOMAIN') {
      return resource.site.identifier.toLowerCase() === normalizedDomain;
    }

    const identifier = resource.site.identifier
      .replace(/^https?:\/\//, '')
      .replace(/\/+$/, '')
      .toLowerCase();
    return identifier === normalizedDomain || identifier === `www.${normalizedDomain}`;
  }) ?? null;
}

export type SearchQueryRow = {
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

export async function getSearchQueries(
  accessToken: string,
  siteUrl: string,
  startDate: string,
  endDate: string,
  rowLimit = 25,
): Promise<SearchQueryRow[]> {
  const res = await fetch(`${GOOGLE_SEARCH_CONSOLE_BASE}/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      startDate,
      endDate,
      dimensions: ['query'],
      rowLimit,
      orderBy: [{ fieldName: 'clicks', sortOrder: 'DESCENDING' }],
    }),
  });
  if (!res.ok) throw new Error(`Failed to fetch search queries: ${await res.text()}`);
  const data = await res.json();
  return (data.rows ?? []).map((row: any) => ({
    query: row.keys[0],
    clicks: row.clicks,
    impressions: row.impressions,
    ctr: row.ctr,
    position: row.position,
  }));
}
