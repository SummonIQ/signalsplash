import { NextRequest, NextResponse } from 'next/server';
import { getSessions } from '@/lib/analytics/storage';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const appId = searchParams.get('appId') || null;
    const from = searchParams.get('from') ? Number(searchParams.get('from')) : undefined;
    const to = searchParams.get('to') ? Number(searchParams.get('to')) : undefined;
    const limit = searchParams.get('limit') ? Number(searchParams.get('limit')) : 50;
    const offset = searchParams.get('offset') ? Number(searchParams.get('offset')) : 0;

    const data = await getSessions(appId, from, to, limit, offset);
    return NextResponse.json(data);
  } catch (err) {
    console.error('[Analytics] getSessions error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
