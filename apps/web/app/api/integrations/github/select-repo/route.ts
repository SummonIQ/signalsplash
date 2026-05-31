import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/current-user';
import { getDefaultBranch, rescanIntegration } from '@/lib/integrations/github';
import { prisma } from '@/lib/db/prisma';

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const body = (await req.json()) as { app?: string; owner?: string; name?: string };
  const { app: appId, owner, name } = body;
  if (!appId || !owner || !name) {
    return NextResponse.json({ error: 'missing fields' }, { status: 400 });
  }

  const integration = await prisma.githubIntegration.findUnique({
    where: { userId_appId: { userId: user.id, appId } },
  });
  if (!integration) return NextResponse.json({ error: 'not connected' }, { status: 404 });

  const defaultBranch = await getDefaultBranch(integration.accessToken, owner, name);

  await prisma.githubIntegration.update({
    where: { id: integration.id },
    data: { repoOwner: owner, repoName: name, defaultBranch, lastScannedAt: null },
  });

  await rescanIntegration(user.id, appId).catch((err) => console.error('Initial scan failed', err));

  return NextResponse.json({ ok: true });
}
