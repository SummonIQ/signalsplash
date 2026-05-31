import { NextResponse } from 'next/server';
import { APPS } from '@/lib/dashboard/apps';
import { getLastEventPerApp } from '@/lib/analytics/storage';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const ids = APPS.map((a) => a.id);
    const lastSeen = await getLastEventPerApp(ids);
    return NextResponse.json(
      { lastSeen, now: Date.now() },
      { headers: { 'Cache-Control': 'private, max-age=30' } },
    );
  } catch (err) {
    console.error('[Analytics] app-health error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
