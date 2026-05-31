import { NextRequest, NextResponse } from 'next/server';
import { getEventFunnel } from '@/lib/analytics/storage';
import { requireReadApiKey } from '@/lib/public-api';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireReadApiKey(req.headers.get('authorization'));
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const appId = searchParams.get('appId');
  const from = searchParams.get('from') ? Number(searchParams.get('from')) : undefined;
  const to = searchParams.get('to') ? Number(searchParams.get('to')) : undefined;
  const limit = Math.min(Number(searchParams.get('limit') ?? 6), 25);

  if (!appId) {
    return NextResponse.json({ error: 'Missing appId' }, { status: 400 });
  }

  const data = await getEventFunnel(appId, from, to, limit);
  return NextResponse.json(data);
}
