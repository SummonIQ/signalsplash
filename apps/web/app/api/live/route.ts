import { NextRequest, NextResponse } from 'next/server';
import { getLiveSessions } from '@/lib/analytics/storage';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const appId = searchParams.get('appId');
    if (!appId) return NextResponse.json({ error: 'Missing appId' }, { status: 400 });

    const data = await getLiveSessions(appId);
    return NextResponse.json(data);
  } catch (err) {
    console.error('[Analytics] getLiveSessions error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
