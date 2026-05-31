import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth/current-user';
import { exchangeCodeForToken, getAuthenticatedUser } from '@/lib/integrations/github';
import { prisma } from '@/lib/db/prisma';
import { appToSlug } from '@/lib/dashboard/params';
import { APPS } from '@/lib/dashboard/apps';

function getRedirectUri(req: Request) {
  const explicit = process.env.GITHUB_OAUTH_REDIRECT_URI;
  if (explicit) return explicit;
  const url = new URL(req.url);
  return `${url.origin}/api/integrations/github/callback`;
}

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state) return NextResponse.json({ error: 'missing code/state' }, { status: 400 });

  let appId: string;
  let nonce: string;
  try {
    const decoded = JSON.parse(Buffer.from(state, 'base64url').toString('utf8'));
    appId = decoded.appId;
    nonce = decoded.nonce;
  } catch {
    return NextResponse.json({ error: 'invalid state' }, { status: 400 });
  }

  const cookieStore = await cookies();
  const expectedNonce = cookieStore.get('gh_oauth_state')?.value;
  if (!expectedNonce || expectedNonce !== nonce) {
    return NextResponse.json({ error: 'state mismatch' }, { status: 400 });
  }

  const app = APPS.find((a) => a.id === appId);
  if (!app) return NextResponse.json({ error: 'unknown app' }, { status: 400 });

  const accessToken = await exchangeCodeForToken(code, getRedirectUri(req));
  const ghUser = await getAuthenticatedUser(accessToken);

  await prisma.githubIntegration.upsert({
    where: { userId_appId: { userId: user.id, appId } },
    create: {
      userId: user.id,
      appId,
      accessToken,
      githubLogin: ghUser.login,
    },
    update: {
      accessToken,
      githubLogin: ghUser.login,
    },
  });

  const res = NextResponse.redirect(new URL(`/${appToSlug(appId)}/audit?picker=1`, url));
  res.cookies.delete('gh_oauth_state');
  return res;
}
