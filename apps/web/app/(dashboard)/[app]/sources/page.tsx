import type { Metadata } from 'next';
import { Globe2, Link2, Megaphone, MousePointerClick, Search, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { DashboardPage } from '@/components/dashboard-page';
import { getTrafficSources, type TrafficSourceRow } from '@/lib/analytics/storage';
import { ALL_APPS_ID } from '@/lib/dashboard/apps';
import { parseAllAppParam, parseTimeframeParam, timeframeToRange } from '@/lib/dashboard/params';

export const metadata: Metadata = { title: 'Sources — SignalSplash' };

interface PageProps {
  params: Promise<{ app: string }>;
  searchParams: Promise<{ tf?: string; env?: string }>;
}

const CHANNEL_STYLES: Record<string, { dot: string; badge: string; bar: string }> = {
  Direct: {
    dot: 'bg-zinc-400',
    badge: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-300',
    bar: 'linear-gradient(90deg, #a1a1aa, #71717a)',
  },
  'Organic Search': {
    dot: 'bg-emerald-400',
    badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    bar: 'linear-gradient(90deg, #34d399, #10b981)',
  },
  Paid: {
    dot: 'bg-amber-400',
    badge: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    bar: 'linear-gradient(90deg, #fbbf24, #f59e0b)',
  },
  Social: {
    dot: 'bg-pink-400',
    badge: 'border-pink-500/30 bg-pink-500/10 text-pink-300',
    bar: 'linear-gradient(90deg, #f472b6, #ec4899)',
  },
  Email: {
    dot: 'bg-sky-400',
    badge: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
    bar: 'linear-gradient(90deg, #38bdf8, #0ea5e9)',
  },
  'AI Assistants': {
    dot: 'bg-violet-400',
    badge: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
    bar: 'linear-gradient(90deg, #a78bfa, #8b5cf6)',
  },
  Campaign: {
    dot: 'bg-cyan-400',
    badge: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
    bar: 'linear-gradient(90deg, #22d3ee, #06b6d4)',
  },
  Referral: {
    dot: 'bg-blue-400',
    badge: 'border-blue-500/30 bg-blue-500/10 text-blue-300',
    bar: 'linear-gradient(90deg, #60a5fa, #3b82f6)',
  },
  Internal: {
    dot: 'bg-orange-400',
    badge: 'border-orange-500/30 bg-orange-500/10 text-orange-300',
    bar: 'linear-gradient(90deg, #fb923c, #f97316)',
  },
  Other: {
    dot: 'bg-zinc-500',
    badge: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-300',
    bar: 'linear-gradient(90deg, #71717a, #52525b)',
  },
};

function formatNumber(value: number) {
  return value.toLocaleString();
}

function formatPercentage(value: number) {
  return `${(value * 100).toFixed(value > 0 && value < 0.01 ? 1 : 0)}%`;
}

function formatDuration(ms: number) {
  if (!ms) return '—';
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return remaining ? `${minutes}m ${remaining}s` : `${minutes}m`;
}

function timeframeLabel(tf: string) {
  if (tf === '15m') return 'Last 15 minutes';
  if (tf === '1h') return 'Last hour';
  if (tf === 'today') return 'Today';
  if (tf === '1d') return 'Last 24 hours';
  if (tf === '30d') return 'Last 30 days';
  if (tf === 'all') return 'All time';
  return 'Last 7 days';
}

function panelClassName(extra = '') {
  return `rounded-xl border border-x-0 border-t-cyan-400/15 border-b-black/40 bg-[linear-gradient(135deg,rgba(255,255,255,0.03),rgba(255,255,255,0.01)_46%,rgba(0,0,0,0.18)_100%)] ${extra}`;
}

function focusPanelClassName(extra = '') {
  return `rounded-xl border border-cyan-400/15 bg-[linear-gradient(135deg,rgba(255,255,255,0.03),rgba(255,255,255,0.01)_46%,rgba(0,0,0,0.18)_100%)] ${extra}`;
}

const METRIC_CARD_TONE = {
  cyan: {
    card: 'dashboard-card-cyan',
    icon: 'border-cyan-400/20 bg-cyan-400/10 text-cyan-300',
  },
  emerald: {
    card: 'dashboard-card-emerald',
    icon: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300',
  },
  violet: {
    card: 'dashboard-card-violet',
    icon: 'border-violet-400/20 bg-violet-400/10 text-violet-300',
  },
  amber: {
    card: 'dashboard-card-amber',
    icon: 'border-amber-400/20 bg-amber-400/10 text-amber-300',
  },
} as const;

function ChannelBadge({ channel }: { channel: string }) {
  const style = CHANNEL_STYLES[channel] ?? CHANNEL_STYLES.Other;

  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${style.badge}`}>
      {channel}
    </span>
  );
}

function SourceMark({ label, channel }: { label: string; channel: string }) {
  const style = CHANNEL_STYLES[channel] ?? CHANNEL_STYLES.Other;

  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-xs font-semibold text-white">
      <span className={`mr-1 h-2 w-2 rounded-full ${style.dot}`} aria-hidden />
      {label.slice(0, 1).toUpperCase()}
    </span>
  );
}

function MetricCard({
  title,
  value,
  detail,
  icon: Icon,
  tone = 'cyan',
}: {
  title: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone?: keyof typeof METRIC_CARD_TONE;
}) {
  const styles = METRIC_CARD_TONE[tone];

  return (
    <div className={`rounded-xl border dashboard-card ${styles.card} p-4`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-zinc-500">{title}</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-white">{value}</p>
        </div>
        <div className={`rounded-lg border p-2 ${styles.icon}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-3 text-sm text-zinc-500">{detail}</p>
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="flex min-h-32 items-center justify-center rounded-lg border border-dashed border-white/[0.08] bg-black/10 px-4 py-8 text-center text-sm text-zinc-500">
      {label}
    </div>
  );
}

function sourceDetail(source: TrafficSourceRow) {
  const details = [
    source.medium ? `medium: ${source.medium}` : null,
    source.campaign ? `campaign: ${source.campaign}` : null,
    source.referrerHost && source.referrerHost !== source.source ? `referrer: ${source.referrerHost}` : null,
  ].filter(Boolean);

  return details.join(' · ');
}

export default async function SourcesPage({ params, searchParams }: PageProps) {
  const [routeParams, sp] = await Promise.all([params, searchParams]);
  const app = parseAllAppParam(routeParams.app);
  const timeframe = parseTimeframeParam(sp.tf);
  const { from, to } = timeframeToRange(timeframe);
  const appId = app.id === ALL_APPS_ID ? null : app.id;
  const report = await getTrafficSources(appId, from, to);
  const topSource = report.sources[0];
  const topReferrer = report.referrers[0];

  return (
    <DashboardPage
      title="Sources"
      description={`${timeframeLabel(timeframe)} · referrers, campaigns, and acquisition channels · ${app.name}`}
      className="space-y-5"
    >
      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Sessions"
          value={formatNumber(report.totalSessions)}
          detail={`${formatNumber(report.totalVisitors)} visitors · ${formatNumber(report.totalPageViews)} page views`}
          icon={Users}
          tone="cyan"
        />
        <MetricCard
          title="Top Channel"
          value={report.topChannel ?? '—'}
          detail={topSource ? `${formatPercentage(topSource.share)} of sessions from ${topSource.source}` : 'No channel data yet'}
          icon={Globe2}
          tone="emerald"
        />
        <MetricCard
          title="External Referrals"
          value={formatNumber(report.externalReferrerSessions)}
          detail={topReferrer ? `${topReferrer.referrer} is the top referrer` : 'No external referrers yet'}
          icon={Link2}
          tone="violet"
        />
        <MetricCard
          title="Campaign Sessions"
          value={formatNumber(report.campaignSessions)}
          detail={`${report.campaigns.length} UTM campaign group${report.campaigns.length === 1 ? '' : 's'} detected`}
          icon={Megaphone}
          tone="amber"
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1fr_0.85fr]">
        <div className={focusPanelClassName('p-5')}>
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">Channel Mix</h2>
              <p className="mt-1 text-sm text-zinc-500">Sessions grouped by detected acquisition channel.</p>
            </div>
            <Search className="h-4 w-4 text-zinc-600" />
          </div>
          {report.channels.length === 0 ? (
            <EmptyState label="No source data in this timeframe." />
          ) : (
            <div className="space-y-4">
              {report.channels.map((channel) => {
                const style = CHANNEL_STYLES[channel.channel] ?? CHANNEL_STYLES.Other;
                return (
                  <div key={channel.channel} className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} aria-hidden />
                        <span className="truncate text-sm font-medium text-zinc-200">{channel.channel}</span>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="font-mono text-sm text-white">{formatNumber(channel.sessions)}</span>
                        <span className="ml-2 font-mono text-xs text-zinc-500">{formatPercentage(channel.share)}</span>
                      </div>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/[0.05]">
                      <div className="h-full rounded-full" style={{ width: `${Math.max(3, channel.share * 100)}%`, background: style.bar }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className={focusPanelClassName('p-5')}>
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">Top Referrers</h2>
              <p className="mt-1 text-sm text-zinc-500">External domains that sent visitors to the site.</p>
            </div>
            <Link2 className="h-4 w-4 text-zinc-600" />
          </div>
          {report.referrers.length === 0 ? (
            <EmptyState label="No external referrers in this timeframe." />
          ) : (
            <div className="space-y-3">
              {report.referrers.slice(0, 8).map((referrer) => (
                <div key={referrer.referrer} className="flex items-center justify-between gap-4 rounded-lg border border-white/[0.05] bg-black/10 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-200">{referrer.referrer}</p>
                    {referrer.rawReferrer ? (
                      <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-600" title={referrer.rawReferrer}>
                        {referrer.rawReferrer}
                      </p>
                    ) : null}
                    <p className="mt-0.5 text-xs text-zinc-500">{formatNumber(referrer.visitors)} visitors · {formatNumber(referrer.pageViews)} page views</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-sm text-white">{formatNumber(referrer.sessions)}</p>
                    <p className="font-mono text-xs text-zinc-500">{formatPercentage(referrer.share)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className={panelClassName('overflow-hidden')}>
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">Traffic Sources</h2>
            <p className="mt-1 text-sm text-zinc-500">Direct, referral, campaign, search, social, email, and assistant traffic.</p>
          </div>
          <MousePointerClick className="h-4 w-4 text-zinc-600" />
        </div>
        {report.sources.length === 0 ? (
          <div className="p-5">
            <EmptyState label="No sessions found for this timeframe." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="bg-white/[0.025] text-xs uppercase tracking-[0.14em] text-zinc-600">
                <tr>
                  <th className="px-5 py-3 font-medium">Source</th>
                  <th className="px-4 py-3 font-medium">Channel</th>
                  <th className="px-4 py-3 text-right font-medium">Sessions</th>
                  <th className="px-4 py-3 text-right font-medium">Visitors</th>
                  <th className="px-4 py-3 text-right font-medium">Page Views</th>
                  <th className="px-4 py-3 text-right font-medium">Bounce</th>
                  <th className="px-5 py-3 text-right font-medium">Avg. Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {report.sources.map((source) => (
                  <tr key={`${source.kind}:${source.source}:${source.medium ?? ''}:${source.campaign ?? ''}`} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <SourceMark label={source.source} channel={source.channel} />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-zinc-100">{source.source}</p>
                          <p className="mt-0.5 truncate text-xs text-zinc-500">{sourceDetail(source) || source.kind}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3"><ChannelBadge channel={source.channel} /></td>
                    <td className="px-4 py-3 text-right font-mono text-zinc-200">
                      {formatNumber(source.sessions)}
                      <span className="ml-2 text-xs text-zinc-600">{formatPercentage(source.share)}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-zinc-400">{formatNumber(source.visitors)}</td>
                    <td className="px-4 py-3 text-right font-mono text-zinc-400">{formatNumber(source.pageViews)}</td>
                    <td className="px-4 py-3 text-right font-mono text-zinc-400">{formatPercentage(source.bounceRate)}</td>
                    <td className="px-5 py-3 text-right font-mono text-zinc-400">{formatDuration(source.avgDuration)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={panelClassName('overflow-hidden')}>
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">Campaigns</h2>
            <p className="mt-1 text-sm text-zinc-500">UTM sources, media, and campaigns captured from session entry events.</p>
          </div>
          <Megaphone className="h-4 w-4 text-zinc-600" />
        </div>
        {report.campaigns.length === 0 ? (
          <div className="p-5">
            <EmptyState label="No UTM campaign sessions found in this timeframe." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-white/[0.025] text-xs uppercase tracking-[0.14em] text-zinc-600">
                <tr>
                  <th className="px-5 py-3 font-medium">Campaign</th>
                  <th className="px-4 py-3 font-medium">Medium</th>
                  <th className="px-4 py-3 text-right font-medium">Sessions</th>
                  <th className="px-4 py-3 text-right font-medium">Visitors</th>
                  <th className="px-5 py-3 text-right font-medium">Bounce</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {report.campaigns.map((campaign) => (
                  <tr key={`${campaign.source}:${campaign.medium ?? ''}:${campaign.campaign ?? ''}`} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3">
                      <p className="font-medium text-zinc-100">{campaign.campaign || campaign.source}</p>
                      <p className="mt-0.5 text-xs text-zinc-500">source: {campaign.source}</p>
                    </td>
                    <td className="px-4 py-3 text-zinc-400">{campaign.medium ?? '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-zinc-200">
                      {formatNumber(campaign.sessions)}
                      <span className="ml-2 text-xs text-zinc-600">{formatPercentage(campaign.share)}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-zinc-400">{formatNumber(campaign.visitors)}</td>
                    <td className="px-5 py-3 text-right font-mono text-zinc-400">{formatPercentage(campaign.bounceRate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </DashboardPage>
  );
}
