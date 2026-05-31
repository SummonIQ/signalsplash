import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { mergePullRequest } from '@/lib/integrations/seo-fix';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: { appId?: string; prNumber?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const { appId, prNumber } = body;
  if (!appId || typeof prNumber !== 'number') {
    return NextResponse.json({ error: 'Missing appId or prNumber' }, { status: 400 });
  }

  const integration = await prisma.githubIntegration.findUnique({
    where: { userId_appId: { userId: session.user.id, appId } },
  });
  if (!integration?.repoOwner || !integration.repoName) {
    return NextResponse.json({ error: 'GitHub repo not connected' }, { status: 412 });
  }

  try {
    const result = await mergePullRequest(integration, prNumber);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to merge PR.' }, { status: 500 });
  }
}
