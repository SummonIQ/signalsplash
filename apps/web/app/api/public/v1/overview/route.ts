import { NextRequest, NextResponse } from 'next/server';
import {
  getActivityHeatmap,
  getDailyStats,
  getEventFunnel,
  getSessions,
  getSummary,
  getTrafficSources,
  getWebVitals,
} from '@/lib/analytics/storage';
import { requireReadApiKey } from '@/lib/public-api';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireReadApiKey(req.headers.get('authorization'));
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const appId = searchParams.get('appId');
  const from = searchParams.get('from') ? Number(searchParams.get('from')) : undefined;
  const to = searchParams.get('to') ? Number(searchParams.get('to')) : undefined;
  const timezone = searchParams.get('timezone') ?? 'UTC';
  const chartFrom = from ?? Date.now() - 7 * 86400000;
  const chartTo = to ?? Date.now();

  if (!appId) {
    return NextResponse.json({ error: 'Missing appId' }, { status: 400 });
  }

  const [summary, daily, activityHeatmap, eventFunnel, trafficSources, webVitals, sessions] =
    await Promise.all([
      getSummary(appId, from, to),
      getDailyStats(appId, chartFrom, chartTo, timezone),
      getActivityHeatmap(appId, chartFrom, chartTo, timezone),
      getEventFunnel(appId, from, to),
      getTrafficSources(appId, from, to),
      getWebVitals(appId, from, to),
      getSessions(appId, from, to, 10, 0),
    ]);

  return NextResponse.json({
    appId,
    range: { from: from ?? null, to: to ?? null, timezone },
    summary,
    daily,
    activityHeatmap,
    eventFunnel,
    trafficSources,
    webVitals,
    recentSessions: sessions.sessions,
  });
}
