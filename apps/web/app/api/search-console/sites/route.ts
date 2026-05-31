import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth/server';
import {
  GOOGLE_SEARCH_CONSOLE_SCOPE,
  GOOGLE_SITE_VERIFICATION_SCOPE,
  findVerifiedResource,
  findIntegratedSite,
  getDnsTxtVerificationToken,
  getValidAccessToken,
  listSites,
  listVerifiedResources,
} from '@/lib/search-console/client';
import { parseAppParam } from '@/lib/dashboard/params';
import { ALL_APPS, APPS } from '@/lib/dashboard/apps';
import { prisma } from '@/lib/db/prisma';
import { headers } from 'next/headers';

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const requestedAppId = searchParams.get('app');
  const apps = requestedAppId ? [parseAppParam(requestedAppId)] : APPS;

  try {
    const accessToken = await getValidAccessToken(session.user.id);
    const token = await prisma.googleSearchConsoleToken.findUnique({
      where: { userId: session.user.id },
      select: { scope: true },
    });
    const sites = await listSites(accessToken);
    const verifiedResources = token?.scope?.includes(GOOGLE_SITE_VERIFICATION_SCOPE)
      ? await listVerifiedResources(accessToken)
      : [];
    const resolvedProjects = await Promise.all(apps.map(async (app) => {
      const domains = app.domains.map(async (domain) => {
        const match = findIntegratedSite(domain, sites);
        const verified = findVerifiedResource(domain, verifiedResources);
        const verificationToken =
          !verified && token?.scope?.includes(GOOGLE_SITE_VERIFICATION_SCOPE)
            ? await getDnsTxtVerificationToken(accessToken, domain).catch(() => null)
            : null;
        return {
          domain,
          integrated: Boolean(match),
          verified: Boolean(verified),
          property: match?.siteUrl ?? null,
          permissionLevel: match?.permissionLevel ?? null,
          verificationToken,
          verificationRecordName: domain,
          verificationMethod: 'DNS_TXT',
        };
      });
      const resolvedDomains = domains.length ? await Promise.all(domains) : [];
      const activeIntegration = resolvedDomains.find((integration) => integration.integrated) ?? null;
      const allVerified = resolvedDomains.every((item) => item.verified);

      return {
        appId: app.id,
        name: app.name,
        status: allVerified && resolvedDomains.every((item) => item.integrated)
          ? 'healthy'
          : resolvedDomains.some((item) => item.verified || item.integrated)
            ? 'partial'
            : 'missing',
        activeSiteUrl: activeIntegration?.property ?? null,
        domains: resolvedDomains,
      };
    }));
    const integrations = resolvedProjects.flatMap((project) => project.domains);
    const activeIntegration = resolvedProjects.find((project) => project.activeSiteUrl)?.activeSiteUrl ?? null;

    return NextResponse.json({
      connected: true,
      sites,
      app: requestedAppId
        ? { id: apps[0].id, name: apps[0].name, domains: apps[0].domains }
        : { id: ALL_APPS.id, name: ALL_APPS.name, domains: APPS.flatMap((app) => app.domains) },
      integration: {
        status: integrations.every((item) => item.integrated && item.verified)
          ? 'healthy'
          : integrations.some((item) => item.integrated || item.verified)
            ? 'partial'
            : 'missing',
        canManageProperties: token?.scope?.includes(GOOGLE_SEARCH_CONSOLE_SCOPE) ?? false,
        canManageVerification: token?.scope?.includes(GOOGLE_SITE_VERIFICATION_SCOPE) ?? false,
        activeSiteUrl: activeIntegration,
        domains: integrations,
        projects: resolvedProjects,
      },
    });
  } catch (err: any) {
    if (err.message?.includes('No Google Search Console token')) {
      const projects = apps.map((app) => ({
        appId: app.id,
        name: app.name,
        status: 'missing',
        activeSiteUrl: null,
        domains: app.domains.map((domain) => ({
          domain,
          integrated: false,
          verified: false,
          property: null,
          permissionLevel: null,
          verificationToken: null,
          verificationRecordName: domain,
          verificationMethod: 'DNS_TXT',
        })),
      }));

      return NextResponse.json({
        connected: false,
        sites: [],
        app: requestedAppId
          ? { id: apps[0].id, name: apps[0].name, domains: apps[0].domains }
          : { id: ALL_APPS.id, name: ALL_APPS.name, domains: APPS.flatMap((app) => app.domains) },
        integration: {
          status: 'disconnected',
          canManageProperties: false,
          canManageVerification: false,
          activeSiteUrl: null,
          domains: projects.flatMap((project) => project.domains),
          projects,
        },
      });
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
