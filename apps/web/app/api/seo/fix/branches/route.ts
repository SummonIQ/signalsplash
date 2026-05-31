import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { listBranches } from '@/lib/integrations/seo-fix';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const appId = new URL(req.url).searchParams.get('appId');
  if (!appId) return NextResponse.json({ error: 'Missing appId' }, { status: 400 });

  const integration = await prisma.githubIntegration.findUnique({
    where: { userId_appId: { userId: session.user.id, appId } },
  });
  if (!integration?.repoOwner || !integration.repoName) {
    return NextResponse.json({ error: 'GitHub repo not connected' }, { status: 412 });
  }

  try {
    const branches = await listBranches(integration);
    return NextResponse.json({
      branches,
      defaultBranch: integration.defaultBranch,
      repo: `${integration.repoOwner}/${integration.repoName}`,
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to list branches.' }, { status: 500 });
  }
}
