'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { DashboardPage } from '@/components/dashboard-page';
import { ScrollShadow } from '@/components/scroll-shadow';
import { CountryFlag } from '@/components/country-flag';
import {
  ResizableTableDividerOverlay,
  ResizableTableFrame,
  useResizableTableColumns,
} from '@/components/use-resizable-table-columns';
import {
  DataTable,
  DataTableHead,
  DataTableHeaderCell,
  DataTableHeaderRow,
} from '@/components/data-table';

interface User {
  id: string;
  anonymousId: string;
  userId: string | null;
  name: string | null;
  email: string | null;
  fingerprint: string | null;
  sessionCount: number;
  totalPageViews: number;
  deviceType: string;
  browser: string | null;
  os: string | null;
  userAgent: string | null;
  requestUserAgent: string | null;
  acceptLanguage: string | null;
  trafficType: 'human' | 'automation' | 'crawler' | 'ai' | 'monitoring' | 'unknown' | null;
  trafficName: string | null;
  isAutomated: boolean | null;
  country: string | null;
  city: string | null;
  region: string | null;
  postal: string | null;
  timezone: string | null;
  isp: string | null;
  upgradeIntentEvents?: number | null;
  planLimitEvents?: number | null;
  lockedFeatureEvents?: number | null;
  checkoutStartedEvents?: number | null;
  upgradeIntentLastSeenAt?: number | null;
  firstSeenAt: number;
  lastSeenAt: number;
}

function timeAgo(ts: number) {
  const diff = Date.now() - ts;
  if (diff < 60_000) return `${Math.round(diff / 1000)}s ago`;
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.round(diff / 3_600_000)}h ago`;
  return `${Math.round(diff / 86_400_000)}d ago`;
}

function truncateMiddle(value: string | null | undefined, start = 8, end = 6) {
  if (!value) return '—';
  if (value.length <= start + end + 1) return value;
  return `${value.slice(0, start)}…${value.slice(-end)}`;
}

function formatLocation(user: User) {
  return [user.city, user.region, user.country].filter(Boolean).join(', ') || user.country || '—';
}

function formatLocationMeta(user: User) {
  const parts = [user.postal, user.timezone, user.isp].filter(Boolean);
  return parts.join(' · ') || null;
}

function formatDevice(user: User) {
  return [user.browser, user.os].filter(Boolean).join(' · ') || '—';
}

function getTrafficLabel(user: User) {
  switch (user.trafficType) {
    case 'ai':
      return { label: 'AI agent', tone: 'text-fuchsia-400', dot: 'bg-fuchsia-400/90' };
    case 'crawler':
      return { label: 'Crawler', tone: 'text-amber-400', dot: 'bg-amber-400/90' };
    case 'automation':
      return { label: 'Automation', tone: 'text-rose-400', dot: 'bg-rose-400/90' };
    case 'monitoring':
      return { label: 'Monitor', tone: 'text-violet-400', dot: 'bg-violet-400/90' };
    default:
      return null;
  }
}

function getUpgradeIntent(user: User) {
  const total = Number(user.upgradeIntentEvents ?? 0);
  const planLimits = Number(user.planLimitEvents ?? 0);
  const lockedFeatures = Number(user.lockedFeatureEvents ?? 0);
  const checkoutStarts = Number(user.checkoutStartedEvents ?? 0);
  const score = Math.min(100, total * 8 + planLimits * 22 + lockedFeatures * 18 + checkoutStarts * 30);
  const label = score >= 70 ? 'High' : score >= 30 ? 'Warm' : total > 0 ? 'Low' : 'None';
  const tone = score >= 70
    ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300'
    : score >= 30
      ? 'border-amber-400/20 bg-amber-400/10 text-amber-300'
      : total > 0
        ? 'border-cyan-400/20 bg-cyan-400/10 text-cyan-300'
        : 'border-white/[0.06] bg-white/[0.02] text-zinc-500';

  return { score, label, tone, total, planLimits, lockedFeatures, checkoutStarts };
}

interface UsersContentProps {
  appId: string;
  appSlug: string;
  appName: string;
  from?: number;
  to?: number;
}

export function UsersContent({ appId, appSlug, appName, from, to }: UsersContentProps) {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const columns = [
    { key: 'user', label: 'User', defaultWidth: 220, minWidth: 180 },
    { key: 'activity', label: 'Activity', defaultWidth: 150, minWidth: 120 },
    { key: 'intent', label: 'Upgrade intent', defaultWidth: 160, minWidth: 130 },
    { key: 'fingerprint', label: 'Fingerprint', defaultWidth: 180, minWidth: 140 },
    { key: 'device', label: 'Device', defaultWidth: 220, minWidth: 180 },
    { key: 'location', label: 'Location', defaultWidth: 220, minWidth: 180 },
    { key: 'seen', label: 'Seen', defaultWidth: 150, minWidth: 120 },
  ];
  const columnCount = columns.length;
  const { activeDividerKey, dividerOffsets, getColumnWidth, totalTableWidth, startColumnResize } = useResizableTableColumns(columns, {
    storageKey: 'signalsplash.users-table.column-widths.v1',
  });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setUsers([]);
    const params = new URLSearchParams({ appId, limit: '50' });
    if (from) params.set('from', String(from));
    if (to) params.set('to', String(to));

    fetch(`/api/users?${params.toString()}`)
      .then((r) => r.json())
      .then((d: { users?: User[] }) => { if (!cancelled) { setUsers(d.users ?? []); setLoading(false); } })
      .catch(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [appId, from, to]);

  return (
    <DashboardPage
      title="Users"
      description={`Identified & anonymous users · ${appName}`}
    >
      <div className="rounded-xl border dashboard-card dashboard-card-quiet dashboard-card-border-only overflow-hidden">
        <ScrollShadow axes="horizontal" size="md" scrollClassName="overflow-y-hidden">
        <ResizableTableFrame totalTableWidth={totalTableWidth}>
        <DataTable fixedLayout style={{ minWidth: totalTableWidth }}>
          <colgroup>
            {columns.map((column) => (
              <col key={column.key} style={{ width: getColumnWidth(column) }} />
            ))}
          </colgroup>
          <DataTableHead tinted={false}>
            <DataTableHeaderRow>
              {columns.map((column) => (
                <DataTableHeaderCell key={column.key}>{column.label}</DataTableHeaderCell>
              ))}
            </DataTableHeaderRow>
          </DataTableHead>
          <tbody className="divide-y divide-white/[0.04]">
            {loading ? (
              <tr>
                <td colSpan={columnCount} className="px-6 py-6 text-sm text-zinc-500">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                    Loading users...
                  </span>
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={columnCount} className="pl-6 py-6 text-sm text-zinc-600">No users yet</td></tr>
            ) : users.map((u) => (
              (() => {
                const trafficLabel = getTrafficLabel(u);
                const primaryIdentity = u.name || u.email || u.userId;
                const upgradeIntent = getUpgradeIntent(u);
                const secondaryIdentity = u.name
                  ? (u.email || u.userId)
                  : (u.email && u.userId ? u.userId : null);
                return (
                  <tr
                    key={u.id}
                    className="cursor-pointer transition-colors hover:bg-white/[0.02] [&>td]:align-top"
                    onClick={() => router.push(`/${appSlug}/users/${u.id}`)}
                  >
                    <td className="border-r border-white/[0.025] pl-6 py-3 last:border-r-0">
                      <Link
                        href={`/${appSlug}/users/${u.id}`}
                        className="group"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {primaryIdentity ? (
                          <div>
                            <p className="text-sm font-medium text-zinc-200 transition-colors group-hover:text-cyan-400">{primaryIdentity}</p>
                            {secondaryIdentity ? (
                              <p className="text-xs text-zinc-500">{secondaryIdentity}</p>
                            ) : null}
                          </div>
                        ) : (
                          <p className="font-mono text-xs text-zinc-500 group-hover:text-cyan-400 transition-colors">{u.anonymousId?.slice(0, 14)}…</p>
                        )}
                      </Link>
                    </td>
                    <td className="border-r border-white/[0.025] px-4 py-3 last:border-r-0">
                      <div className="text-zinc-300 tabular-nums">{u.sessionCount ?? 0} sessions</div>
                      <div className="text-xs text-zinc-500 tabular-nums">{u.totalPageViews ?? 0} page views</div>
                    </td>
                    <td className="border-r border-white/[0.025] px-4 py-3 last:border-r-0">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${upgradeIntent.tone}`}>
                        {upgradeIntent.label} {upgradeIntent.score > 0 ? `${upgradeIntent.score}` : ''}
                      </span>
                      <div className="mt-1 text-[11px] text-zinc-600">
                        {upgradeIntent.total > 0
                          ? `${upgradeIntent.total} signal${upgradeIntent.total === 1 ? '' : 's'}${u.upgradeIntentLastSeenAt ? ` · ${timeAgo(Number(u.upgradeIntentLastSeenAt))}` : ''}`
                          : 'No upgrade signals'}
                      </div>
                      {upgradeIntent.planLimits || upgradeIntent.lockedFeatures || upgradeIntent.checkoutStarts ? (
                        <div className="mt-0.5 text-[11px] text-zinc-600">
                          {[
                            upgradeIntent.planLimits ? `${upgradeIntent.planLimits} limits` : null,
                            upgradeIntent.lockedFeatures ? `${upgradeIntent.lockedFeatures} locked` : null,
                            upgradeIntent.checkoutStarts ? `${upgradeIntent.checkoutStarts} checkout` : null,
                          ].filter(Boolean).join(' · ')}
                        </div>
                      ) : null}
                    </td>
                    <td className="border-r border-white/[0.025] px-4 py-3 last:border-r-0">
                      <div className="font-mono text-xs text-zinc-300" title={u.fingerprint ?? undefined}>
                        {truncateMiddle(u.fingerprint)}
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-zinc-600" title={u.anonymousId ?? undefined}>
                        anon {truncateMiddle(u.anonymousId, 6, 4)}
                      </div>
                    </td>
                    <td className="border-r border-white/[0.025] px-4 py-3 last:border-r-0">
                      <div className="space-y-0.5 leading-tight">
                      <div className="text-zinc-300 capitalize">{u.deviceType ?? '—'}</div>
                      <div className="text-xs text-zinc-500">{formatDevice(u)}</div>
                      {trafficLabel && (
                        <div className={`inline-flex items-center gap-1.5 text-[11px] ${trafficLabel.tone}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${trafficLabel.dot}`} />
                          <span>{trafficLabel.label}{u.trafficName ? ` · ${u.trafficName}` : ''}</span>
                        </div>
                      )}
                      {(u.requestUserAgent || u.userAgent) && (
                        <div
                          className="max-w-[220px] truncate text-[11px] text-zinc-600"
                          title={u.requestUserAgent ?? u.userAgent ?? undefined}
                        >
                          {u.requestUserAgent ?? u.userAgent}
                        </div>
                      )}
                      {u.acceptLanguage && (
                        <div className="text-[11px] text-zinc-600">
                          {u.acceptLanguage}
                        </div>
                      )}
                      </div>
                    </td>
                    <td className="border-r border-white/[0.025] px-4 py-3 last:border-r-0">
                      <div className="flex items-center gap-1.5 text-zinc-300">
                        <CountryFlag code={u.country} />
                        <span>{formatLocation(u)}</span>
                      </div>
                      {formatLocationMeta(u) && (
                        <div className="mt-1 max-w-[240px] truncate text-xs text-zinc-500" title={formatLocationMeta(u) ?? undefined}>
                          {formatLocationMeta(u)}
                        </div>
                      )}
                    </td>
                    <td className="border-r border-white/[0.025] pr-6 px-4 py-3 last:border-r-0">
                      <div className="text-zinc-300">{timeAgo(u.lastSeenAt)}</div>
                      <div className="text-xs text-zinc-600">First seen {timeAgo(u.firstSeenAt)}</div>
                    </td>
                  </tr>
                );
              })()
            ))}
          </tbody>
        </DataTable>
        <ResizableTableDividerOverlay
          activeDividerKey={activeDividerKey}
          columns={columns}
          dividerOffsets={dividerOffsets}
          startColumnResize={startColumnResize}
        />
        </ResizableTableFrame>
        </ScrollShadow>
      </div>
    </DashboardPage>
  );
}
