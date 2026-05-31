import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth/server';
import { exchangeCodeForTokens } from '@/lib/search-console/client';
import { prisma } from '@/lib/db/prisma';
import { headers } from 'next/headers';

function popupCompletionResponse(targetUrl: string) {
  return new Response(
    `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Google Search Console</title>
  </head>
  <body style="background:#09090b;color:#e4e4e7;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;">
    <p style="font-size:14px;">Search Console connected. Refreshing dashboard…</p>
    <script>
      if (window.opener && !window.opener.closed) {
        window.opener.location.href = ${JSON.stringify(targetUrl)};
      }
      window.close();
    </script>
  </body>
</html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.redirect(new URL('/login', req.url));

  const { searchParams } = new URL(req.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error');
  const state = searchParams.get('state');
  const popup = state === 'popup';

  if (error || !code) {
    const targetUrl = new URL('/searches?error=oauth_denied', req.url).toString();
    return popup
      ? popupCompletionResponse(targetUrl)
      : NextResponse.redirect(new URL('/searches?error=oauth_denied', req.url));
  }

  const requestOrigin = req.nextUrl.origin;
  const appUrl = requestOrigin.includes('localhost')
    ? requestOrigin
    : process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? requestOrigin;
  const redirectUri = `${appUrl}/api/search-console/callback`;

  try {
    const tokens = await exchangeCodeForTokens(code, redirectUri);
    const expiresAt = new Date(Date.now() + tokens.expires_in * 1000);

    await prisma.googleSearchConsoleToken.upsert({
      where: { userId: session.user.id },
      create: {
        id: crypto.randomUUID(),
        userId: session.user.id,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt,
        scope: tokens.scope,
      },
      update: {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt,
        scope: tokens.scope,
      },
    });

    const targetUrl = new URL('/searches?connected=1', req.url).toString();
    return popup
      ? popupCompletionResponse(targetUrl)
      : NextResponse.redirect(new URL('/searches?connected=1', req.url));
  } catch (err) {
    console.error('[GSC] OAuth callback error:', err);
    const targetUrl = new URL('/searches?error=oauth_failed', req.url).toString();
    return popup
      ? popupCompletionResponse(targetUrl)
      : NextResponse.redirect(new URL('/searches?error=oauth_failed', req.url));
  }
}
