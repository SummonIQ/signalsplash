import { NextRequest, NextResponse } from 'next/server';
import { getActivityHeatmap } from '@/lib/analytics/storage';
import { requireReadApiKey } from '@/lib/public-api';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireReadApiKey(req.headers.get('authorization'));
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const appId = searchParams.get('appId');
  const from = searchParams.get('from') ? Number(searchParams.get('from')) : Date.now() - 30 * 86400000;
  const to = searchParams.get('to') ? Number(searchParams.get('to')) : Date.now();
  const timezone = searchParams.get('timezone') ?? 'UTC';

  if (!appId) {
    return NextResponse.json({ error: 'Missing appId' }, { status: 400 });
  }

  const data = await getActivityHeatmap(appId, from, to, timezone);
  return NextResponse.json(data);
}
