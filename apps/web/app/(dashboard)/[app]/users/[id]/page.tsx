import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Globe, Monitor, User } from 'lucide-react';
import { DashboardPage } from '@/components/dashboard-page';
import { CountryFlag } from '@/components/country-flag';
import { getUserProfile } from '@/lib/analytics/storage';
import { notFound } from 'next/navigation';

export const metadata: Metadata = { title: 'User Profile — SignalSplash' };

function timeAgo(ts: number | Date) {
  const diff = Date.now() - new Date(ts).getTime();
  if (diff < 60_000) return `${Math.round(diff / 1000)}s ago`;
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.round(diff / 3_600_000)}h ago`;
  return `${Math.round(diff / 86_400_000)}d ago`;
}

function fmtDuration(ms: number) {
  if (!ms) return '—';
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

interface PageProps {
  params: Promise<{ app: string; id: string }>;
}

export default async function UserProfilePage({ params }: PageProps) {
  const { app, id } = await params;
  const { user, sessions, recentEvents } = await getUserProfile(id);

  if (!user) notFound();

  const backHref = `/${app}/users`;
  const userLocation = [user.city, user.region, user.country].filter(Boolean).join(', ') || '—';

  return (
    <DashboardPage
      before={(
        <Link href={backHref} className="flex items-center gap-1.5 text-xs text-zinc-500 transition-colors hover:text-zinc-300">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Users
        </Link>
      )}
      title={(
        <span className="inline-flex items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-cyan-400/10 ring-1 ring-cyan-400/20">
            <User className="h-6 w-6 text-cyan-400" />
          </span>
          <span>{user.name ?? 'Anonymous User'}</span>
        </span>
      )}
      description={user.email ?? user.anonymousId}
      descriptionClassName={user.email ? undefined : 'mt-0.5 font-mono text-xs text-zinc-600'}
    >
      {/* Stats row */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Sessions', value: user.sessionCount ?? sessions.length },
          { label: 'Page Views', value: user.totalPageViews ?? 0 },
          { label: 'Location', value: userLocation },
          { label: 'Last Seen', value: timeAgo(user.lastSeenAt) },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border dashboard-card dashboard-card-cyan dashboard-card-border-only p-4">
            <p className="text-xs text-zinc-500 mb-1">{stat.label}</p>
            <p className="text-lg font-semibold text-white truncate">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Sessions list */}
        <div className="rounded-xl border dashboard-card dashboard-card-quiet dashboard-card-border-only overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.06]">
            <h2 className="text-sm font-semibold text-white">Sessions ({sessions.length})</h2>
          </div>
          <div className="divide-y divide-white/[0.04]">
            {sessions.length === 0 ? (
              <p className="px-5 py-5 text-sm text-zinc-600">No sessions</p>
            ) : sessions.map((s: Record<string, unknown>) => (
              <div key={String(s.id)} className="px-5 py-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-xs text-zinc-600">{String(s.id).slice(0, 12)}…</span>
                  <span className="text-xs text-zinc-500">{timeAgo(Number(s.startedAt))}</span>
                </div>
                <div className="flex items-center gap-3 text-xs text-zinc-500">
                  <span className="flex items-center gap-1"><Monitor className="h-3 w-3" />{String(s.deviceType ?? '—')}</span>
                  <span>{String(s.browser ?? '')} {String(s.os ?? '')}</span>
                  <span className="flex items-center gap-1">
                    {s.country ? <CountryFlag code={String(s.country)} /> : <Globe className="h-3 w-3" />}
                    {[s.city, s.country].filter(Boolean).join(', ') || '—'}
                  </span>
                  <span className="ml-auto">{Number(s.pageViews ?? 0)} pages · {fmtDuration(Number(s.duration ?? 0))}</span>
                </div>
                {s.entryPageTitle ? (
                  <div className="mt-1">
                    <p className="truncate text-xs text-zinc-400">{String(s.entryPageTitle)}</p>
                    {s.entryPage ? <p className="truncate font-mono text-[11px] text-zinc-600">{String(s.entryPage)}</p> : null}
                  </div>
                ) : s.entryPage != null && s.entryPage !== '' ? (
                  <p className="mt-1 font-mono text-xs text-zinc-600 truncate">{String(s.entryPage)}</p>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        {/* Recent events */}
        <div className="rounded-xl border dashboard-card dashboard-card-quiet dashboard-card-border-only overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.06]">
            <h2 className="text-sm font-semibold text-white">Recent Events</h2>
          </div>
          <div className="divide-y divide-white/[0.04] max-h-[500px] overflow-y-auto">
            {recentEvents.length === 0 ? (
              <p className="px-5 py-5 text-sm text-zinc-600">No events</p>
            ) : recentEvents.map((ev: Record<string, unknown>) => (
              <div key={String(ev.id)} className="px-5 py-2.5 flex items-start gap-3">
                <span className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] ${
                  ev.type === 'pageview' ? 'bg-cyan-400/10 text-cyan-400' :
                  ev.type === 'click' ? 'bg-amber-400/10 text-amber-400' :
                  'bg-zinc-400/10 text-zinc-400'
                }`}>{String(ev.type)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs text-zinc-300">{String(ev.path || ev.name || '—')}</p>
                  {ev.title != null && ev.title !== '' && <p className="truncate text-[10px] text-zinc-600">{String(ev.title)}</p>}
                </div>
                <span className="shrink-0 text-[10px] text-zinc-600">{timeAgo(Number(ev.timestamp))}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardPage>
  );
}
