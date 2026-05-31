import { NextResponse } from 'next/server';
import { getAggregateSummary } from '@/lib/analytics/storage';
import { APPS } from '@/lib/dashboard/apps';

export const revalidate = 300; // cache for 5 minutes

export async function GET() {
  try {
    const appIds = APPS.map((a) => a.id);
    const summary = await getAggregateSummary(appIds);
    return NextResponse.json({
      totalPageViews: summary.totalPageViews,
      uniqueVisitors: summary.uniqueVisitors,
      totalSessions: summary.totalSessions,
      appCount: appIds.length,
    });
  } catch {
    return NextResponse.json({ totalPageViews: 0, uniqueVisitors: 0, totalSessions: 0, appCount: 0 });
  }
}
