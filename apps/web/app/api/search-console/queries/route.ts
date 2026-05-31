import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth/server';
import { getValidAccessToken, getSearchQueries } from '@/lib/search-console/client';
import { headers } from 'next/headers';

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const siteUrl = searchParams.get('siteUrl');
  const startDate = searchParams.get('startDate') ?? daysAgo(28);
  const endDate = searchParams.get('endDate') ?? daysAgo(0);
  const limit = Math.min(Number(searchParams.get('limit') ?? '25'), 100);

  if (!siteUrl) return NextResponse.json({ error: 'Missing siteUrl' }, { status: 400 });

  try {
    const accessToken = await getValidAccessToken(session.user.id);
    const rows = await getSearchQueries(accessToken, siteUrl, startDate, endDate, limit);
    return NextResponse.json({ rows, siteUrl, startDate, endDate });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}
