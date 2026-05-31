import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { DashboardPage } from '@/components/dashboard-page';
import { OverviewDashboard, type OverviewComparisonData, type OverviewSummaryData } from '@/components/overview-dashboard';
import { RealtimeIndicator } from '@/components/realtime-indicator';
import {
  getActivityHeatmap,
  getAggregateEventFunnel,
  getAggregateActivityHeatmap,
  getAggregateDaily,
  getAggregateSummary,
  getDailyStats,
  getEventFunnel,
  getSummary,
  getSummaryComparison,
  type FunnelStep,
} from '@/lib/analytics/storage';
import { ALL_APPS_ID } from '@/lib/dashboard/apps';
import { getCurrentUser } from '@/lib/auth/current-user';
import { listVisibleProjects } from '@/lib/dashboard/project-preferences';
import { parseAllAppParam, parseTimeframeParam, timeframeToRange } from '@/lib/dashboard/params';

export const metadata: Metadata = { title: 'Overview — SignalSplash' };

interface PageProps {
  params: Promise<{ app: string }>;
  searchParams: Promise<{ tf?: string; env?: string }>;
}

export default async function OverviewPage({ params, searchParams }: PageProps) {
  const [routeParams, sp] = await Promise.all([params, searchParams]);
  const cookieStore = await cookies();
  const app = parseAllAppParam(routeParams.app);
  const timeframe = parseTimeframeParam(sp.tf);
  const timezone = cookieStore.get('signalsplash_tz')?.value || 'UTC';
  const { from, to } = timeframeToRange(timeframe);
  const user = await getCurrentUser();

  const isAll = app.id === ALL_APPS_ID;
  const visibleProjects = user ? await listVisibleProjects(user.id) : [];
  const appIds = isAll ? visibleProjects.map((entry) => entry.id) : [app.id];
  const heatmapFrom = from ?? Date.now() - 30 * 86400000;
  const heatmapTo = to ?? Date.now();

  let summary: Awaited<ReturnType<typeof getSummary>> | Awaited<ReturnType<typeof getAggregateSummary>>;
  let chartData: Awaited<ReturnType<typeof getDailyStats>> | Awaited<ReturnType<typeof getAggregateDaily>>;
  let previousPeriod: OverviewComparisonData | null = null;
  let heatmapData: Awaited<ReturnType<typeof getActivityHeatmap>> | Awaited<ReturnType<typeof getAggregateActivityHeatmap>>;
  let funnelData: FunnelStep[] = [];

  try {
    [summary, chartData, heatmapData, funnelData] = await Promise.all([
      isAll
        ? getAggregateSummary(appIds, from, to)
        : getSummary(app.id, from, to),
      isAll
        ? getAggregateDaily(appIds, from ?? Date.now() - 7 * 86400000, to ?? Date.now(), timezone)
        : getDailyStats(app.id, from ?? Date.now() - 7 * 86400000, to ?? Date.now(), timezone),
      isAll
        ? getAggregateActivityHeatmap(appIds, heatmapFrom, heatmapTo, timezone)
        : getActivityHeatmap(app.id, heatmapFrom, heatmapTo, timezone),
      isAll
        ? getAggregateEventFunnel(appIds, from, to)
        : getEventFunnel(app.id, from, to),
    ]);

    if (!isAll && from && to) {
      previousPeriod = await getSummaryComparison(app.id, from, to);
    }
  } catch {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <p className="text-sm font-medium text-zinc-400">Database unavailable</p>
        <p className="mt-1 text-xs text-zinc-600">Could not connect to the analytics database. Please try refreshing.</p>
      </div>
    );
  }

  const timeframeLabel =
    timeframe === '7d' ? 'Last 7 days' :
    timeframe === '30d' ? 'Last 30 days' :
    timeframe === 'today' ? 'Today' : 'All time';

  return (
    <DashboardPage
      title="Overview"
      description={`${timeframeLabel} · ${app.name}`}
      actions={<RealtimeIndicator appId={isAll ? undefined : app.id} />}
      className="space-y-4"
    >
      <OverviewDashboard
        isAll={isAll}
        appId={app.id}
        appName={app.name}
        appDomains={isAll ? visibleProjects.flatMap((entry) => entry.domains) : app.domains}
        projectApps={visibleProjects}
        timeframeLabel={timeframeLabel}
        summary={summary as OverviewSummaryData}
        previousPeriod={previousPeriod}
        chartData={chartData as Array<{ date: string; views?: number; visitors?: number; total?: number } & Record<string, string | number | undefined>>}
        heatmapData={heatmapData}
        funnelData={funnelData}
      />
    </DashboardPage>
  );
}
