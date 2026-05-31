import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import {
  GOOGLE_SEARCH_CONSOLE_SCOPE,
  GOOGLE_SITE_VERIFICATION_SCOPE,
  addSite,
  deleteSite,
  findIntegratedSite,
  getDnsTxtVerificationToken,
  getValidAccessToken,
  listSites,
  verifyDomainOwnership,
} from '@/lib/search-console/client';

const VERCEL_API_BASE = 'https://api.vercel.com';
const DEFAULT_VERCEL_TEAM_ID = 'team_zutrOtMkm08pJONBJPjpgWaI';

type VercelDomainInfoResponse = {
  domain?: {
    nameservers?: string[];
    intendedNameservers?: string[];
  };
};

type VercelDnsRecord = {
  name: string;
  type: string;
  value: string;
};

type VercelDnsRecordsResponse = {
  records?: VercelDnsRecord[];
};

function getDomainFromSiteUrl(siteUrl: string) {
  const normalized = siteUrl.trim().toLowerCase();
  if (normalized.startsWith('sc-domain:')) {
    return normalized.slice('sc-domain:'.length).trim();
  }

  try {
    return new URL(normalized).hostname.replace(/^www\./, '').trim();
  } catch {
    return normalized.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '').trim();
  }
}

function normalizeNameservers(values: string[] | undefined) {
  return (values ?? []).map((value) => value.trim().toLowerCase()).sort();
}

function usesVercelDns(nameservers: string[] | undefined, intendedNameservers: string[] | undefined) {
  const current = normalizeNameservers(nameservers);
  const intended = normalizeNameservers(intendedNameservers);
  return current.length > 0
    && current.length === intended.length
    && current.every((value, index) => value === intended[index]);
}

async function ensureVercelDnsTxtRecord(domain: string, value: string) {
  const token = process.env.VERCEL_API_TOKEN;
  const teamId = process.env.VERCEL_TEAM_ID ?? process.env.VERCEL_ORG_ID ?? DEFAULT_VERCEL_TEAM_ID;

  if (!token || !teamId || !value) {
    return { autoManaged: false, created: false, reason: 'missing_credentials' as const };
  }

  const domainRes = await fetch(`${VERCEL_API_BASE}/v5/domains/${encodeURIComponent(domain)}?teamId=${encodeURIComponent(teamId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });

  if (domainRes.status === 404) {
    return { autoManaged: false, created: false, reason: 'domain_not_found' as const };
  }

  if (!domainRes.ok) {
    throw new Error(`Failed to load Vercel domain info: ${await domainRes.text()}`);
  }

  const domainData = await domainRes.json() as VercelDomainInfoResponse;
  if (!usesVercelDns(domainData.domain?.nameservers, domainData.domain?.intendedNameservers)) {
    return { autoManaged: false, created: false, reason: 'external_dns' as const };
  }

  const recordsRes = await fetch(`${VERCEL_API_BASE}/v4/domains/${encodeURIComponent(domain)}/records?limit=100&teamId=${encodeURIComponent(teamId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });

  if (!recordsRes.ok) {
    throw new Error(`Failed to load Vercel DNS records: ${await recordsRes.text()}`);
  }

  const recordsData = await recordsRes.json() as VercelDnsRecordsResponse;
  const hasMatchingRecord = (recordsData.records ?? []).some((record) =>
    record.type === 'TXT'
      && record.name === ''
      && record.value === value,
  );

  if (hasMatchingRecord) {
    return { autoManaged: true, created: false, reason: 'already_exists' as const };
  }

  const createRes = await fetch(`${VERCEL_API_BASE}/v2/domains/${encodeURIComponent(domain)}/records?teamId=${encodeURIComponent(teamId)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: '',
      type: 'TXT',
      value,
      ttl: 60,
      comment: 'SignalSplash Google Search Console verification',
    }),
  });

  if (!createRes.ok) {
    throw new Error(`Failed to create Vercel TXT record: ${await createRes.text()}`);
  }

  return { autoManaged: true, created: true, reason: 'created' as const };
}

async function verifyDomainOwnershipWithRetry(accessToken: string, domain: string, attempts = 4) {
  let lastError: unknown;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      await verifyDomainOwnership(accessToken, domain);
      return;
    } catch (error) {
      lastError = error;
      if (attempt === attempts - 1) break;
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
  }

  throw lastError;
}

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null) as { siteUrl?: string } | null;
  const siteUrl = body?.siteUrl?.trim();

  if (!siteUrl) {
    return NextResponse.json({ error: 'Missing siteUrl.' }, { status: 400 });
  }

  const token = await prisma.googleSearchConsoleToken.findUnique({
    where: { userId: session.user.id },
    select: { scope: true },
  });

  if (!token?.scope.includes(GOOGLE_SEARCH_CONSOLE_SCOPE)) {
    return NextResponse.json({
      error: 'Reconnect Google Search Console to grant property management access before editing properties.',
      code: 'scope_upgrade_required',
    }, { status: 409 });
  }

  try {
    const accessToken = await getValidAccessToken(session.user.id);
    let autoVerified = false;

    try {
      await addSite(accessToken, siteUrl);
    } catch (error) {
      const domain = getDomainFromSiteUrl(siteUrl);

      if (!domain || !token.scope.includes(GOOGLE_SITE_VERIFICATION_SCOPE)) {
        throw error;
      }

      const verificationToken = await getDnsTxtVerificationToken(accessToken, domain);
      await ensureVercelDnsTxtRecord(domain, verificationToken);
      await verifyDomainOwnershipWithRetry(accessToken, domain);
      await addSite(accessToken, siteUrl);
      autoVerified = true;
    }

    const sites = await listSites(accessToken);
    const match = sites.find((site) => site.siteUrl === siteUrl) ?? null;

    return NextResponse.json({
      success: true,
      siteUrl,
      property: match,
      autoVerified,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? 'Failed to add property.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const siteUrl = searchParams.get('siteUrl')?.trim();

  if (!siteUrl) {
    return NextResponse.json({ error: 'Missing siteUrl.' }, { status: 400 });
  }

  const token = await prisma.googleSearchConsoleToken.findUnique({
    where: { userId: session.user.id },
    select: { scope: true },
  });

  if (!token?.scope.includes(GOOGLE_SEARCH_CONSOLE_SCOPE)) {
    return NextResponse.json({
      error: 'Reconnect Google Search Console to grant property management access before editing properties.',
      code: 'scope_upgrade_required',
    }, { status: 409 });
  }

  try {
    const accessToken = await getValidAccessToken(session.user.id);
    await deleteSite(accessToken, siteUrl);
    return NextResponse.json({ success: true, siteUrl });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? 'Failed to delete property.' }, { status: 500 });
  }
}
