import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth/server';
import { getOAuthUrl } from '@/lib/search-console/client';
import { headers } from 'next/headers';

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const requestOrigin = req.nextUrl.origin;
  const appUrl = requestOrigin.includes('localhost')
    ? requestOrigin
    : process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? requestOrigin;
  const redirectUri = `${appUrl}/api/search-console/callback`;
  const state = searchParams.get('popup') === '1' ? 'popup' : undefined;
  const url = getOAuthUrl(redirectUri, state);
  return NextResponse.redirect(url);
}
