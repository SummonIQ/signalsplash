'use client';

import { Check, ChevronDown, Copy, Filter, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DashboardPage } from '@/components/dashboard-page';
import { ScrollShadow } from '@/components/scroll-shadow';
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
import { APP_MAP } from '@/lib/dashboard/apps';

interface AnalyticsEvent {
  id: string;
  name: string;
  type: string;
  anonymous_id?: string;
  anonymousId?: string;
  user_id?: string | null;
  userId?: string | null;
  userEmail?: string | null;
  userName?: string | null;
  properties: Record<string, unknown>;
  context?: Record<string, unknown> | null;
  timestamp: number;
  appId: string;
}

const typeColor: Record<string, string> = {
  pageview: 'bg-cyan-400/10 text-cyan-300 border-cyan-400/20',
  track: 'bg-violet-400/10 text-violet-300 border-violet-400/20',
  identify: 'bg-amber-400/10 text-amber-300 border-amber-400/20',
  webvitals: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/20',
};

const typeDotColor: Record<string, string> = {
  pageview: 'bg-cyan-400',
  track: 'bg-violet-400',
  identify: 'bg-amber-400',
  webvitals: 'bg-emerald-400',
};

function timeAgo(ts: number) {
  const diff = Date.now() - ts;
  if (diff < 60_000) return `${Math.round(diff / 1000)}s ago`;
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.round(diff / 3_600_000)}h ago`;
  if (diff < 4 * 86_400_000) {
    const days = Math.max(1, Math.round(diff / 86_400_000));
    return `${days} day${days === 1 ? '' : 's'} ago`;
  }

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(new Date(ts));
}

function getPath(e: AnalyticsEvent): string {
  const props = e.properties as Record<string, unknown> | undefined;
  const propsPage = props?.page as Record<string, unknown> | undefined;
  const ctx = e.context as Record<string, unknown> | undefined;
  const ctxPage = ctx?.page as Record<string, unknown> | undefined;
  return (
    (propsPage?.path as string)
    ?? (props?.path as string)
    ?? (ctxPage?.path as string)
    ?? (ctx?.path as string)
    ?? '—'
  );
}

interface EventsContentProps {
  appId: string | null;
  appName: string;
  isAllProjects: boolean;
  from?: number;
  to?: number;
}

function getProjectMeta(appId: string) {
  const app = APP_MAP[appId];
  return app ? { name: app.name, domain: app.domains[0] ?? '' } : { name: appId, domain: '' };
}

function getAnonymousId(e: AnalyticsEvent) {
  return e.anonymous_id ?? e.anonymousId ?? '';
}

function getUserId(e: AnalyticsEvent) {
  return e.user_id ?? e.userId ?? null;
}

function AnonymousIdTooltip({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => { setOpen(false); setCopied(false); }}
    >
      <span className="text-zinc-600 italic">Unknown</span>
      {open && (
        <span className="pointer-events-auto absolute left-0 top-full z-30 mt-1 flex items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.08] bg-[rgba(15,15,18,0.92)] px-2 py-1 text-[11px] text-zinc-200 shadow-xl backdrop-blur-md">
          <span className="font-mono text-zinc-400">{id}</span>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); handleCopy(); }}
            className="rounded p-0.5 text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-zinc-200"
            aria-label="Copy ID"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          </button>
        </span>
      )}
    </span>
  );
}

export function EventsContent({ appId, appName, isAllProjects, from, to }: EventsContentProps) {
  const [events, setEvents] = useState<AnalyticsEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showHeartbeats, setShowHeartbeats] = useState(false);
  const [showWebVitals, setShowWebVitals] = useState(false);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const hiddenCount =
    (showHeartbeats ? 0 : 1) + (showWebVitals ? 0 : 1);
  const columns = [
    { key: 'time', label: 'Time', defaultWidth: 120, minWidth: 104 },
    { key: 'event', label: 'Event', defaultWidth: 220, minWidth: 160 },
    ...(isAllProjects ? [{ key: 'project', label: 'Project', defaultWidth: 180, minWidth: 140 }] : []),
    { key: 'page', label: 'Page', defaultWidth: 220, minWidth: 160 },
    { key: 'user', label: 'User', defaultWidth: 160, minWidth: 120 },
  ];
  const columnCount = columns.length;
  const { activeDividerKey, dividerOffsets, getColumnWidth, totalTableWidth, startColumnResize } = useResizableTableColumns(columns);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setEvents([]);

    async function fetchEvents() {
      try {
        const params = new URLSearchParams({ limit: '50' });
        if (appId) params.set('appId', appId);
        if (from) params.set('from', String(from));
        if (to) params.set('to', String(to));
        const res = await fetch(`/api/events?${params.toString()}`);
        const data = await res.json() as { events?: AnalyticsEvent[] };
        if (!cancelled) {
          setEvents(data.events ?? []);
          setLoading(false);
        }
      } catch {
        if (!cancelled) setLoading(false);
      }
    }

    fetchEvents();
    intervalRef.current = setInterval(fetchEvents, 5000);

    return () => {
      cancelled = true;
      clearInterval(intervalRef.current);
    };
  }, [appId, from, to]);

  return (
    <DashboardPage
      title="Events"
      description={`Live event stream · ${appName}`}
    >
      <div className="rounded-xl border dashboard-card dashboard-card-quiet dashboard-card-border-only overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-6 py-3">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs text-zinc-500">Live · refreshes every 5s</span>
          </div>
          <div className="relative">
            <button
              type="button"
              onClick={() => setFilterMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-md border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5 text-xs text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200 transition-colors"
            >
              <Filter className="h-3 w-3" />
              Filters
              {hiddenCount > 0 && (
                <span className="rounded-full bg-cyan-400/15 px-1.5 text-[10px] font-medium text-cyan-300">
                  {hiddenCount}
                </span>
              )}
              <ChevronDown className="h-3 w-3" />
            </button>
            {filterMenuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setFilterMenuOpen(false)} />
                <div className="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-white/[0.08] bg-zinc-900 py-1 shadow-xl">
                  <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-600">
                    Show event types
                  </p>
                  <label className="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs text-zinc-400 hover:bg-white/5 hover:text-zinc-200 transition-colors">
                    <input
                      type="checkbox"
                      checked={showHeartbeats}
                      onChange={(e) => setShowHeartbeats(e.target.checked)}
                      className="h-3 w-3 cursor-pointer accent-cyan-400"
                    />
                    Session heartbeats
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs text-zinc-400 hover:bg-white/5 hover:text-zinc-200 transition-colors">
                    <input
                      type="checkbox"
                      checked={showWebVitals}
                      onChange={(e) => setShowWebVitals(e.target.checked)}
                      className="h-3 w-3 cursor-pointer accent-cyan-400"
                    />
                    Web vitals
                  </label>
                </div>
              </>
            )}
          </div>
        </div>
        <ScrollShadow axes="horizontal" size="md" scrollClassName="overflow-y-hidden">
        <ResizableTableFrame totalTableWidth={totalTableWidth}>
        <DataTable fixedLayout style={{ minWidth: totalTableWidth }}>
          <colgroup>
            {columns.map((column) => (
              <col key={column.key} style={{ width: getColumnWidth(column) }} />
            ))}
          </colgroup>
          <DataTableHead>
            <DataTableHeaderRow className="border-white/[0.04]">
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
                    Loading events...
                  </span>
                </td>
              </tr>
            ) : (() => {
              const visible = events.filter((e) => {
                if (!showHeartbeats && (e.name === 'session_heartbeat' || e.type === 'session_heartbeat')) return false;
                if (!showWebVitals && (e.type === 'web_vital' || e.type === 'webvitals' || e.name === 'web_vital')) return false;
                return true;
              });
              if (visible.length === 0) {
                return (
                  <tr><td colSpan={columnCount} className="pl-6 py-6 text-sm text-zinc-600">No events yet</td></tr>
                );
              }
              return visible.map((e) => (
              <tr key={e.id} className="transition-colors hover:bg-white/[0.02] [&>td]:align-top">
                <td className="border-r border-white/[0.025] pl-6 pr-4 py-3 text-xs text-zinc-500 last:border-r-0 whitespace-nowrap">
                  {timeAgo(e.timestamp)}
                </td>
                <td className="border-r border-white/[0.025] px-4 py-3 last:border-r-0">
                  <div className="flex items-start gap-2.5">
                    <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${typeDotColor[e.type] ?? 'bg-zinc-500'}`} />
                    <span className="font-mono text-xs text-zinc-300">{e.name ?? e.type}</span>
                  </div>
                </td>
                {isAllProjects && (
                  <td className="border-r border-white/[0.025] px-4 py-3 text-xs last:border-r-0">
                    <div className="text-zinc-300">{getProjectMeta(e.appId).name}</div>
                    <div className="text-zinc-600">{getProjectMeta(e.appId).domain || '—'}</div>
                  </td>
                )}
                <td className="border-r border-white/[0.025] px-4 py-3 font-mono text-xs text-zinc-500 last:border-r-0">{getPath(e)}</td>
                <td className="border-r border-white/[0.025] px-4 py-3 font-mono text-xs text-zinc-500 last:border-r-0">
                  {e.userName || e.userEmail ? (
                    <span className="block min-w-0">
                      <span className="block truncate text-zinc-300">{e.userName ?? e.userEmail}</span>
                      {e.userName && e.userEmail ? (
                        <span className="block truncate text-zinc-600">{e.userEmail}</span>
                      ) : null}
                    </span>
                  ) : getUserId(e) ? (
                    getUserId(e)
                  ) : (
                    <AnonymousIdTooltip id={getAnonymousId(e)} />
                  )}
                </td>
              </tr>
              ));
            })()}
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
