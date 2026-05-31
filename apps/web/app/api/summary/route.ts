import { NextRequest, NextResponse } from 'next/server';
import { getSummary } from '@/lib/analytics/storage';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const appId = searchParams.get('appId');
    const from = searchParams.get('from') ? Number(searchParams.get('from')) : undefined;
    const to = searchParams.get('to') ? Number(searchParams.get('to')) : undefined;

    if (!appId) return NextResponse.json({ error: 'Missing appId' }, { status: 400 });

    const data = await getSummary(appId, from, to);
    return NextResponse.json(data);
  } catch (err) {
    console.error('[Analytics] getSummary error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
