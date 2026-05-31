import { NextRequest, NextResponse } from 'next/server';
import { getClickstream } from '@/lib/analytics/storage';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get('sessionId');
    if (!sessionId) return NextResponse.json({ error: 'Missing sessionId' }, { status: 400 });

    const data = await getClickstream(sessionId);
    return NextResponse.json(data);
  } catch (err) {
    console.error('[Analytics] getClickstream error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
