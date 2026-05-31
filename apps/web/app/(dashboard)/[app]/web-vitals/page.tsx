import type { Metadata } from 'next';
import { DashboardPage } from '@/components/dashboard-page';
import { ScrollShadow } from '@/components/scroll-shadow';
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableHeaderRow,
  DataTableRow,
} from '@/components/data-table';
import { parseAllAppParam, parseTimeframeParam, timeframeToRange } from '@/lib/dashboard/params';
import { getWebVitals, type WebVitalSample } from '@/lib/analytics/storage';

export const metadata: Metadata = { title: 'Web Vitals — SignalSplash' };

const METRIC_NAMES: Record<string, string> = {
  LCP: 'Largest Contentful Paint',
  FID: 'First Input Delay',
  CLS: 'Cumulative Layout Shift',
  FCP: 'First Contentful Paint',
  TTFB: 'Time to First Byte',
  INP: 'Interaction to Next Paint',
};

const METRIC_THRESHOLDS: Record<string, { good: number; ni: number; unit: string }> = {
  LCP: { good: 2500, ni: 4000, unit: 'ms' },
  FID: { good: 100, ni: 300, unit: 'ms' },
  CLS: { good: 0.1, ni: 0.25, unit: '' },
  FCP: { good: 1800, ni: 3000, unit: 'ms' },
  TTFB: { good: 800, ni: 1800, unit: 'ms' },
  INP: { good: 200, ni: 500, unit: 'ms' },
};

const METRIC_GUIDANCE: Record<string, { detail: string; tips: string[] }> = {
  LCP: {
    detail: 'Largest visible content is taking too long to render.',
    tips: [
      'Compress and preload the hero image or main above-the-fold media.',
      'Reduce blocking font, CSS, and third-party script work before the hero renders.',
      'Serve cached HTML or stream the first viewport sooner.',
    ],
  },
  FID: {
    detail: 'The page is slow to react to the first user input.',
    tips: [
      'Split large client bundles and defer non-critical scripts.',
      'Move expensive startup work out of the first interaction path.',
      'Keep input handlers small and schedule follow-up work after paint.',
    ],
  },
  CLS: {
    detail: 'Visible content is moving after users start reading or interacting.',
    tips: [
      'Set explicit dimensions for images, embeds, ads, and async content.',
      'Reserve space for banners, alerts, and late-loading UI.',
      'Avoid inserting content above existing text unless the space is preallocated.',
    ],
  },
  FCP: {
    detail: 'The first visible content is delayed.',
    tips: [
      'Inline critical CSS for the first viewport.',
      'Remove render-blocking scripts from the document head.',
      'Reduce server response time and avoid heavy layout work before first paint.',
    ],
  },
  TTFB: {
    detail: 'The server or edge response is slow before rendering starts.',
    tips: [
      'Cache stable routes and data fetches close to users.',
      'Move slow API/database calls out of the initial response when possible.',
      'Check cold starts, redirects, middleware, and auth checks on affected pages.',
    ],
  },
  INP: {
    detail: 'Interactions are taking too long to paint the next visual update.',
    tips: [
      'Profile the slow interaction and reduce synchronous React work.',
      'Virtualize long lists and avoid re-rendering whole dashboards on one click.',
      'Debounce expensive filters/search and move heavy calculations off the main thread.',
    ],
  },
};

function getRating(metric: string, value: number): 'good' | 'needs-improvement' | 'poor' {
  const t = METRIC_THRESHOLDS[metric];
  if (!t) return 'good';
  if (value <= t.good) return 'good';
  if (value <= t.ni) return 'needs-improvement';
  return 'poor';
}

function formatValue(metric: string, value: number) {
  const t = METRIC_THRESHOLDS[metric];
  if (!t) return String(value);
  if (t.unit === 'ms') return value >= 1000 ? `${(value / 1000).toFixed(1)}s` : `${Math.round(value)}ms`;
  return value.toFixed(3);
}

function thresholdLabel(metric: string) {
  const t = METRIC_THRESHOLDS[metric];
  if (!t) return 'No threshold configured';
  return `Good <= ${formatValue(metric, t.good)} · Needs work <= ${formatValue(metric, t.ni)}`;
}

function getFocusPage(metric: string, samples: Array<{ metric: string; value: number; path: string | null; title: string | null }>) {
  const pageStats = new Map<string, { path: string; title: string | null; values: number[]; poor: number }>();
  for (const sample of samples) {
    if (sample.metric !== metric) continue;
    const path = sample.path || 'Unknown page';
    const current = pageStats.get(path) ?? { path, title: sample.title, values: [], poor: 0 };
    current.values.push(sample.value);
    const rating = getRating(metric, sample.value);
    if (rating !== 'good') current.poor += 1;
    if (!current.title && sample.title) current.title = sample.title;
    pageStats.set(path, current);
  }

  const pages = [...pageStats.values()].map((page) => {
    const values = page.values.sort((a, b) => a - b);
    const p75 = values[Math.floor(values.length * 0.75)] ?? 0;
    return { ...page, p75 };
  });

  return pages.sort((a, b) => b.poor - a.poor || b.p75 - a.p75 || b.values.length - a.values.length)[0] ?? null;
}

function percentile(values: number[], p: number) {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length * p)] ?? null;
}

function getPageVitalRows(samples: WebVitalSample[]) {
  const pages = new Map<string, {
    path: string;
    title: string | null;
    count: number;
    issues: number;
    devices: Map<string, number>;
    metrics: Map<string, number[]>;
  }>();

  for (const sample of samples) {
    if (!sample.metric) continue;
    const path = sample.path || 'Unknown page';
    const page = pages.get(path) ?? {
      path,
      title: sample.title,
      count: 0,
      issues: 0,
      devices: new Map<string, number>(),
      metrics: new Map<string, number[]>(),
    };
    page.count += 1;
    page.title ||= sample.title;
    if (getRating(sample.metric, sample.value) !== 'good') page.issues += 1;
    if (sample.deviceType) {
      page.devices.set(sample.deviceType, (page.devices.get(sample.deviceType) ?? 0) + 1);
    }
    page.metrics.set(sample.metric, [...(page.metrics.get(sample.metric) ?? []), sample.value]);
    pages.set(path, page);
  }

  return [...pages.values()]
    .map((page) => {
      const metricRows = [...page.metrics.entries()].map(([metric, values]) => ({
        metric,
        p75: percentile(values, 0.75),
        count: values.length,
      }));
      const worstMetric = metricRows
        .filter((metric) => metric.p75 != null)
        .sort((a, b) => {
          const aRating = getRating(a.metric, a.p75!);
          const bRating = getRating(b.metric, b.p75!);
          const rank = { poor: 2, 'needs-improvement': 1, good: 0 };
          return rank[bRating] - rank[aRating] || b.p75! - a.p75!;
        })[0] ?? null;
      const topDevice = [...page.devices.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'unknown';

      return {
        ...page,
        worstMetric,
        topDevice,
      };
    })
    .sort((a, b) => b.issues - a.issues || b.count - a.count)
    .slice(0, 10);
}

const ratingStyles: Record<string, { badge: string }> = {
  good: { badge: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/20' },
  'needs-improvement': { badge: 'bg-amber-400/10 text-amber-300 border-amber-400/20' },
  poor: { badge: 'bg-red-400/10 text-red-300 border-red-400/20' },
};

interface PageProps {
  params: Promise<{ app: string }>;
  searchParams: Promise<{ tf?: string; env?: string }>;
}

export default async function WebVitalsPage({ params, searchParams }: PageProps) {
  const [routeParams, sp] = await Promise.all([params, searchParams]);
  const app = parseAllAppParam(routeParams.app);
  const timeframe = parseTimeframeParam(sp.tf);
  const { from, to } = timeframeToRange(timeframe);

  const appId = app.id === '__all__' ? 'signalsplash' : app.id;
  const vitalsData = await getWebVitals(appId, from, to);

  const vitals = vitalsData.metrics.map((m) => ({
    ...m,
    name: METRIC_NAMES[m.metric] ?? m.metric,
    rating: m.p75 != null ? getRating(m.metric, m.p75) : null,
  }));
  const pageRows = getPageVitalRows(vitalsData.samples);

  return (
    <DashboardPage
      title="Web Vitals"
      description={`Core Web Vitals performance · ${app.name}`}
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {vitals.map((v) => {
          const hasData = v.p75 != null;
          const styles = v.rating ? ratingStyles[v.rating] : ratingStyles.good;
          const cardTone = v.rating === 'poor' ? 'dashboard-card-rose' : v.rating === 'needs-improvement' ? 'dashboard-card-amber' : 'dashboard-card-emerald';
          const guidance = METRIC_GUIDANCE[v.metric];
          const focusPage = getFocusPage(v.metric, vitalsData.samples);
          return (
            <div key={v.metric} className={`rounded-xl border dashboard-card ${cardTone} p-5`}>
              <div className="mb-4 flex items-start justify-between">
                <div>
                  <p className="font-mono text-lg font-bold text-white">{v.metric}</p>
                  <p className="text-xs text-zinc-600">{v.name}</p>
                </div>
                {hasData && v.rating && (
                  <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${styles.badge}`}>
                    {v.rating === 'needs-improvement' ? 'needs work' : v.rating}
                  </span>
                )}
              </div>
              {hasData ? (
                <>
                  <p className="mb-1 text-3xl font-bold text-white">{formatValue(v.metric, v.p75!)}</p>
                  <p className="text-xs text-zinc-600">{v.count} samples · {thresholdLabel(v.metric)}</p>
                  <div className="mt-4 space-y-1 border-t border-white/[0.04] pt-4 text-xs text-zinc-500">
                    <div className="flex justify-between">
                      <span>p75</span>
                      <span className="text-zinc-400">{formatValue(v.metric, v.p75!)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>avg</span>
                      <span className="text-zinc-400">{v.avg != null ? formatValue(v.metric, v.avg) : '—'}</span>
                    </div>
                  </div>
                  {guidance && (
                    <div className="mt-4 border-t border-white/[0.04] pt-4">
                      <p className="text-xs font-medium text-zinc-300">{v.rating === 'good' ? 'Keep stable' : guidance.detail}</p>
                      {focusPage && (
                        <p className="mt-2 truncate text-xs text-zinc-500" title={focusPage.title ?? focusPage.path}>
                          Focus: <span className="font-mono text-zinc-400">{focusPage.path}</span>
                          {' '}({focusPage.values.length} samples, p75 {formatValue(v.metric, focusPage.p75)})
                        </p>
                      )}
                      <ul className="mt-3 space-y-1.5 text-xs text-zinc-500">
                        {guidance.tips.slice(0, v.rating === 'good' ? 1 : 3).map((tip) => (
                          <li key={tip} className="flex gap-2">
                            <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-cyan-400/50" />
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-zinc-600">No data yet</p>
              )}
            </div>
          );
        })}
      </div>

      {pageRows.length > 0 ? (
        <div className="mt-5 overflow-hidden rounded-xl border dashboard-card dashboard-card-quiet dashboard-card-border-only">
          <div className="border-b border-white/[0.06] px-5 py-4">
            <h2 className="text-sm font-semibold text-white">Worst affected pages</h2>
            <p className="mt-1 text-xs text-zinc-500">Prioritized by page samples that miss good thresholds.</p>
          </div>
          <ScrollShadow axes="horizontal" size="md" scrollClassName="overflow-y-hidden">
            <DataTable className="min-w-[760px]">
              <DataTableHead tinted={false}>
                <DataTableHeaderRow>
                  <DataTableHeaderCell>Page</DataTableHeaderCell>
                  <DataTableHeaderCell>Worst metric</DataTableHeaderCell>
                  <DataTableHeaderCell align="right">Issues</DataTableHeaderCell>
                  <DataTableHeaderCell align="right">Samples</DataTableHeaderCell>
                  <DataTableHeaderCell>Likely focus</DataTableHeaderCell>
                </DataTableHeaderRow>
              </DataTableHead>
              <DataTableBody>
                {pageRows.map((page) => {
                  const metric = page.worstMetric;
                  const rating = metric?.p75 != null ? getRating(metric.metric, metric.p75) : 'good';
                  const styles = ratingStyles[rating];
                  return (
                    <DataTableRow key={page.path}>
                      <DataTableCell>
                        <div className="max-w-[320px] truncate font-mono text-xs text-zinc-200" title={page.path}>
                          {page.path}
                        </div>
                        {page.title ? <div className="mt-0.5 max-w-[320px] truncate text-xs text-zinc-600">{page.title}</div> : null}
                      </DataTableCell>
                      <DataTableCell>
                        {metric ? (
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${styles.badge}`}>
                            {metric.metric} {metric.p75 != null ? formatValue(metric.metric, metric.p75) : 'n/a'}
                          </span>
                        ) : (
                          <span className="text-xs text-zinc-600">n/a</span>
                        )}
                      </DataTableCell>
                      <DataTableCell align="right" className="tabular-nums text-zinc-300">{page.issues.toLocaleString()}</DataTableCell>
                      <DataTableCell align="right" className="tabular-nums text-zinc-500">{page.count.toLocaleString()}</DataTableCell>
                      <DataTableCell className="text-xs text-zinc-500">
                        {metric?.metric === 'CLS'
                          ? 'Reserve layout space for late content.'
                          : metric?.metric === 'INP' || metric?.metric === 'FID'
                            ? `Profile ${page.topDevice} interactions.`
                            : metric?.metric === 'TTFB'
                              ? 'Check server, cache, middleware, and data latency.'
                              : 'Inspect above-the-fold media and render-blocking assets.'}
                      </DataTableCell>
                    </DataTableRow>
                  );
                })}
              </DataTableBody>
            </DataTable>
          </ScrollShadow>
        </div>
      ) : null}
    </DashboardPage>
  );
}
