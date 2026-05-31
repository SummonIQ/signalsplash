import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { getAggregateSummary, getAggregateDaily } from '@/lib/analytics/storage';
import { APPS } from '@/lib/dashboard/apps';
import { auth } from '@/lib/auth/server';
import { listVisibleProjects } from '@/lib/dashboard/project-preferences';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const from = searchParams.get('from') ? Number(searchParams.get('from')) : undefined;
    const to = searchParams.get('to') ? Number(searchParams.get('to')) : undefined;
    const type = searchParams.get('type') ?? 'summary';
    const explicitAppIds = searchParams.get('appIds')?.split(',').filter(Boolean);
    const session = await auth.api.getSession({ headers: await headers() });
    const visibleProjects = session?.user?.id
      ? await listVisibleProjects(session.user.id)
      : APPS;
    const appIds = explicitAppIds ?? visibleProjects.map((app) => app.id);

    if (type === 'daily') {
      const data = await getAggregateDaily(appIds, from ?? Date.now() - 7 * 86400000, to ?? Date.now());
      return NextResponse.json(data);
    }

    const data = await getAggregateSummary(appIds, from, to);
    return NextResponse.json(data);
  } catch (err) {
    console.error('[Analytics] aggregate error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
