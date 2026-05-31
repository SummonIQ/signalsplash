import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { getCurrentUser } from '@/lib/auth/current-user';
import { buildAuthorizeUrl } from '@/lib/integrations/github';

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
  const appId = url.searchParams.get('app');
  if (!appId) return NextResponse.json({ error: 'missing app param' }, { status: 400 });

  const nonce = randomBytes(16).toString('hex');
  const state = Buffer.from(JSON.stringify({ appId, nonce })).toString('base64url');

  const redirectUri = getRedirectUri(req);
  const authorizeUrl = buildAuthorizeUrl(state, redirectUri);

  const res = NextResponse.redirect(authorizeUrl);
  res.cookies.set('gh_oauth_state', nonce, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  });
  return res;
}
