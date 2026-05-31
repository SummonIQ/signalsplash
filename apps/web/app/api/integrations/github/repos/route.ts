import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/current-user';
import { listUserRepos } from '@/lib/integrations/github';
import { prisma } from '@/lib/db/prisma';

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const url = new URL(req.url);
  const appId = url.searchParams.get('app');
  if (!appId) return NextResponse.json({ error: 'missing app param' }, { status: 400 });

  const integration = await prisma.githubIntegration.findUnique({
    where: { userId_appId: { userId: user.id, appId } },
  });
  if (!integration) return NextResponse.json({ error: 'not connected' }, { status: 404 });

  const repos = await listUserRepos(integration.accessToken);
  return NextResponse.json({
    repos: repos.map((r) => ({
      fullName: r.full_name,
      owner: r.owner.login,
      name: r.name,
      private: r.private,
      defaultBranch: r.default_branch,
    })),
  });
}
