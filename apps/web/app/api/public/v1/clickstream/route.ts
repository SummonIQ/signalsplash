import { NextRequest, NextResponse } from 'next/server';
import { getClickstream } from '@/lib/analytics/storage';
import { requireReadApiKey } from '@/lib/public-api';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireReadApiKey(req.headers.get('authorization'));
  if (!auth.ok) return auth.response;

  const sessionId = req.nextUrl.searchParams.get('sessionId');
  if (!sessionId) {
    return NextResponse.json({ error: 'Missing sessionId' }, { status: 400 });
  }

  const data = await getClickstream(sessionId);
  return NextResponse.json(data);
}
