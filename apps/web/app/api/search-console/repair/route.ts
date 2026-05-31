import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/server';
import { parseAppParam } from '@/lib/dashboard/params';
import { prisma } from '@/lib/db/prisma';
import {
  GOOGLE_SEARCH_CONSOLE_SCOPE,
  addSite,
  buildSiteCandidates,
  findIntegratedSite,
  getValidAccessToken,
  listSites,
} from '@/lib/search-console/client';

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null) as { appId?: string; domain?: string } | null;
  const app = parseAppParam(body?.appId);
  const domain = app.domains.includes(body?.domain ?? '') ? (body?.domain ?? '') : app.domains[0];

  const token = await prisma.googleSearchConsoleToken.findUnique({
    where: { userId: session.user.id },
    select: { scope: true },
  });

  if (!token) {
    return NextResponse.json({ error: 'Google Search Console is not connected.' }, { status: 400 });
  }

  if (!token.scope.includes(GOOGLE_SEARCH_CONSOLE_SCOPE)) {
    return NextResponse.json({
      error: 'Reconnect Google Search Console to grant property management access before repairing.',
      code: 'scope_upgrade_required',
    }, { status: 409 });
  }

  try {
    const accessToken = await getValidAccessToken(session.user.id);
    const beforeSites = await listSites(accessToken);
    const existing = findIntegratedSite(domain, beforeSites);

    if (existing) {
      return NextResponse.json({
        repaired: true,
        siteUrl: existing.siteUrl,
        permissionLevel: existing.permissionLevel,
        repairedBy: 'already_present',
      });
    }

    const candidates = buildSiteCandidates(domain);
    let lastError = 'Unable to add a Search Console property for this domain.';

    for (const candidate of candidates) {
      try {
        await addSite(accessToken, candidate);
        const refreshedSites = await listSites(accessToken);
        const integrated = findIntegratedSite(domain, refreshedSites);

        if (integrated) {
          return NextResponse.json({
            repaired: true,
            siteUrl: integrated.siteUrl,
            permissionLevel: integrated.permissionLevel,
            repairedBy: candidate,
          });
        }
      } catch (error: any) {
        lastError = error?.message ?? lastError;
      }
    }

    return NextResponse.json({
      error: lastError,
      code: 'repair_failed',
    }, { status: 422 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? 'Repair failed.' }, { status: 500 });
  }
}
