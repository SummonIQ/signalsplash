'use client';

import { Bot, Check, ChevronDown, ChevronRight, Copy, Download, User } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAnalytics } from '@summoniq/signalsplash-client-sdk/react';
import { APP_MAP } from '@/lib/dashboard/apps';
import { CountryFlag } from '@/components/country-flag';
import {
  ResizableTableDividerOverlay,
  ResizableTableFrame,
  useResizableTableColumns,
  type ResizableTableColumn,
} from '@/components/use-resizable-table-columns';
import {
  DataTable,
  DataTableHead,
  DataTableHeaderCell,
  DataTableHeaderRow,
} from '@/components/data-table';
import { ScrollShadow } from '@/components/scroll-shadow';
import {
  ensureFavicons,
  readFaviconCache,
  subscribeFaviconCache,
  type FaviconCache,
} from '@/lib/favicons';

interface Session {
  id: string;
  appId: string;
  country: string;
  city: string;
  region?: string;
  postal?: string;
  isp?: string;
  timezone?: string;
  deviceType: string;
  browser: string;
  os: string;
  pageViews: number;
  duration: number;
  startedAt: number;
  lastActivityAt?: number;
  entryPage: string;
  entryPageTitle?: string | null;
  entryReferrer: string;
  userEmail?: string;
  userName?: string;
  appUserId?: string;
  userAgent?: string | null;
  requestUserAgent?: string | null;
  trafficType?: string | null;
  trafficName?: string | null;
  isAutomated?: boolean;
}

function joinClasses(...args: Array<string | false | null | undefined>): string {
  return args.filter(Boolean).join(' ');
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

const TRAFFIC_BADGE_CLASS: Record<string, string> = {
  ai: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  crawler: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  automation: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  monitoring: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
};

function getProjectMeta(appId: string) {
  const app = APP_MAP[appId];
  return app ? { name: app.name, domain: app.domains[0] ?? '', color: app.color } : { name: appId, domain: '', color: 'zinc' };
}

interface ClickstreamEvent {
  id: string;
  name: string;
  type: string;
  path: string;
  title: string;
  referrer: string;
  timestamp: number | string;
  properties: Record<string, unknown>;
}

type NormalizedClickstreamEvent = Omit<ClickstreamEvent, 'timestamp'> & {
  timestamp: number;
};

type TimelineGroup = {
  id: string;
  pageview: NormalizedClickstreamEvent | null;
  clicks: NormalizedClickstreamEvent[];
  telemetryEvents: NormalizedClickstreamEvent[];
};

type CollapsedTelemetry = {
  type: string;
  count: number;
  first: NormalizedClickstreamEvent;
  last: NormalizedClickstreamEvent;
};

type BuiltTimelineGroup = {
  id: string;
  pageview: NormalizedClickstreamEvent | null;
  clicks: NormalizedClickstreamEvent[];
  telemetry: CollapsedTelemetry[];
};

type PrimaryTimelineEvent = {
  id: string;
  type: 'pageview' | 'click' | 'track';
  timestamp: number;
  left: number;
  referrer: string;
  name: string;
  path: string;
  title: string;
};

type SortKey =
  | 'startedAt'
  | 'project'
  | 'location'
  | 'user'
  | 'entryPage'
  | 'pageViews'
  | 'duration'
  | 'device'
  | 'browserOs';
type SortDirection = 'asc' | 'desc';
type SortState = { key: SortKey; direction: SortDirection } | null;
type TableColumn = ResizableTableColumn & {
  key: string;
  label: string;
  sortKey?: SortKey;
  headerClassName?: string;
};

const clickstreamCache = new Map<string, ClickstreamEvent[]>();

const dotColor: Record<string, string> = {
  cyan: 'bg-cyan-400',
  emerald: 'bg-emerald-400',
  violet: 'bg-violet-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
  blue: 'bg-blue-400',
  pink: 'bg-pink-400',
  zinc: 'bg-zinc-400',
};

const DATACENTER_ISPS =['microsoft', 'amazon', 'google', 'cloudflare', 'digitalocean', 'linode', 'vultr', 'fastly', 'akamai', 'oracle'];

function fmtDuration(ms: number) {
  if (!ms) return '—';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
}

function fmtIsp(isp?: string) {
  if (!isp) return null;
  if (DATACENTER_ISPS.some((dc) => isp.toLowerCase().includes(dc))) return null;
  return isp;
}

function timeAgo(ts: number) {
  const diff = Date.now() - ts;
  if (diff < 60_000) return `${Math.round(diff / 1000)}s ago`;
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.round(diff / 3_600_000)}h ago`;
  return `${Math.round(diff / 86_400_000)}d ago`;
}

function isLiveSession(session: Session) {
  const lastTouch = session.lastActivityAt ?? session.startedAt;
  return Date.now() - lastTouch < 5 * 60 * 1000;
}

function collapseTelemetry(events: NormalizedClickstreamEvent[]) {
  if (events.length === 0) return [];

  const groups: CollapsedTelemetry[] = [];
  for (const event of events) {
    const lastGroup = groups[groups.length - 1];
    if (lastGroup && lastGroup.type === event.type) {
      lastGroup.count += 1;
      lastGroup.last = event;
      continue;
    }
    groups.push({ type: event.type, count: 1, first: event, last: event });
  }

  return groups;
}

function buildTimelineGroups(events: NormalizedClickstreamEvent[]) {
  const groups: TimelineGroup[] = [];
  let activeGroup: TimelineGroup | null = null;

  for (const event of events) {
    if (event.type === 'pageview') {
      activeGroup = {
        id: event.id,
        pageview: event,
        clicks: [],
        telemetryEvents: [],
      };
      groups.push(activeGroup);
      continue;
    }

    if (!activeGroup) {
      activeGroup = {
        id: `preface-${event.id}`,
        pageview: null,
        clicks: [],
        telemetryEvents: [],
      };
      groups.push(activeGroup);
    }

    if (event.type === 'click') {
      activeGroup.clicks.push(event);
      continue;
    }

    activeGroup.telemetryEvents.push(event);
  }

  return groups.map((group) => ({
    id: group.id,
    pageview: group.pageview,
    clicks: group.clicks,
    telemetry: collapseTelemetry(group.telemetryEvents),
  })) satisfies BuiltTimelineGroup[];
}

function telemetryTone(type: string) {
  if (type === 'web_vital' || type === 'webvitals') return 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300';
  if (type === 'identify') return 'border-amber-400/20 bg-amber-400/10 text-amber-300';
  if (type === 'session_heartbeat') return 'border-white/10 bg-white/[0.04] text-zinc-400';
  return 'border-white/10 bg-white/[0.05] text-zinc-300';
}

function fmtClock(ts: number) {
  if (!Number.isFinite(ts)) return '—';
  return new Date(ts).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });
}

function fmtReferrer(referrer?: string) {
  if (!referrer) return 'Unknown';

  function isLocalHost(host: string) {
    const normalized = host.toLowerCase().replace(/\.$/, '');
    return normalized === 'localhost'
      || normalized === '127.0.0.1'
      || normalized === '0.0.0.0'
      || normalized === '::1'
      || normalized.endsWith('.localhost');
  }

  try {
    const url = new URL(referrer);
    const host = url.hostname.replace(/^www\./, '');
    return host && !isLocalHost(host) ? host : 'Unknown';
  } catch {
    const host = referrer.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]?.split(':')[0] || '';
    return host && !isLocalHost(host) ? host : 'Unknown';
  }
}

function fmtPageLabel(path?: string, title?: string) {
  if (path) {
    try {
      const url = new URL(path, 'https://signalsplash.local');
      const resolvedPath = `${url.pathname || '/'}${url.search || ''}` || '/';
      return resolvedPath;
    } catch {
      return path;
    }
  }

  return title || 'Unknown page';
}

function ClickstreamDrawer({ session, isAllProjects }: { session: Session; isAllProjects: boolean }) {
  const [events, setEvents] = useState<ClickstreamEvent[] | null>(null);
  const [loading, setLoading] = useState(true);
  const live = isLiveSession(session);

  useEffect(() => {
    let cancelled = false;

    const cachedEvents = clickstreamCache.get(session.id);
    if (cachedEvents) {
      setEvents(cachedEvents);
      setLoading(false);
    }

    async function fetchClickstream() {
      try {
        const response = await fetch(`/api/clickstream?sessionId=${encodeURIComponent(session.id)}`, {
          cache: 'no-store',
        });
        const data = await response.json() as { events?: ClickstreamEvent[] };
        if (cancelled) return;
        const nextEvents = data.events ?? [];
        clickstreamCache.set(session.id, nextEvents);
        setEvents(nextEvents);
        setLoading(false);
      } catch {
        if (!cancelled) setLoading(false);
      }
    }

    void fetchClickstream();
    if (!live) {
      return () => { cancelled = true; };
    }

    const intervalId = window.setInterval(fetchClickstream, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [live, session.id]);

  const validEvents: NormalizedClickstreamEvent[] = (events ?? [])
    .map((event) => ({
      ...event,
      timestamp: typeof event.timestamp === 'number' ? event.timestamp : Number(event.timestamp),
    }))
    .filter((event) => Number.isFinite(event.timestamp));
  const visibleTimelineEvents = validEvents.filter((event) => event.type === 'pageview' || event.type === 'click' || event.type === 'track');
  const timelineExtentEvents = visibleTimelineEvents.length > 0 ? visibleTimelineEvents : validEvents;
  const sessionStart = timelineExtentEvents.length > 0 ? Math.min(...timelineExtentEvents.map((e) => e.timestamp)) : session.startedAt;
  const sessionEnd = timelineExtentEvents.length > 0 ? Math.max(...timelineExtentEvents.map((e) => e.timestamp)) : session.startedAt;
  const timelineDuration = Math.max(sessionEnd - sessionStart, 1);
  const timelineGroups = validEvents.length > 0 ? buildTimelineGroups(validEvents) : [];
  const trackLeft = visibleTimelineEvents.length <= 1 ? 24 : 0;
  const trackRight = visibleTimelineEvents.length <= 1 ? 76 : 100;
  const markerTop = '28%';

  function getLeftPercent(ts: number) {
    if (!Number.isFinite(ts)) return 0;
    if (visibleTimelineEvents.length === 1) return 50;
    const span = Math.min(88, visibleTimelineEvents.length * 12);
    const start = 50 - span / 2;
    return start + ((ts - sessionStart) / timelineDuration) * span;
  }

  function getDistributedLeft(index: number, total: number) {
    if (total <= 1) return 50;
    return 6 + (index / (total - 1)) * 88;
  }

  const rawPrimaryEvents: PrimaryTimelineEvent[] = validEvents
    .filter(
      (event): event is NormalizedClickstreamEvent & { type: 'pageview' | 'click' | 'track' } =>
        event.type === 'pageview' || event.type === 'click' || event.type === 'track',
    )
    .map((event) => ({
      id: event.id,
      type: event.type,
      timestamp: event.timestamp,
      left: getLeftPercent(event.timestamp),
      referrer: event.referrer,
      name: event.name,
      path: event.path,
      title: event.title,
    }));
  const useDistributedSpacing = rawPrimaryEvents.length >= 10;
  const primaryEvents = rawPrimaryEvents.map((event, index) => ({
    ...event,
    left: useDistributedSpacing ? getDistributedLeft(index, rawPrimaryEvents.length) : event.left,
  }));
  const isDenseTimeline = primaryEvents.length > 12;
  const primaryEventLeftById = new Map(primaryEvents.map((event) => [event.id, event.left]));
  const firstPageviewEvent = primaryEvents.find((event) => event.type === 'pageview');
  const pageviewEvents = primaryEvents.filter((event) => event.type === 'pageview');
  const labeledEvents = pageviewEvents.length > 0
    ? (
        isDenseTimeline
          ? [
              pageviewEvents[0],
              pageviewEvents[Math.floor((pageviewEvents.length - 1) / 2)],
              pageviewEvents[pageviewEvents.length - 1],
            ]
          : pageviewEvents
      ).filter((event, index, items) => event && items.findIndex((item) => item.id === event.id) === index)
    : primaryEvents.slice(0, 1);

  const labeledSourceEvents = firstPageviewEvent
    ? [{
        id: `source-${firstPageviewEvent.id}`,
        label: fmtReferrer(firstPageviewEvent.referrer),
        left: visibleTimelineEvents.length <= 1 ? trackLeft : Math.max(6, firstPageviewEvent.left - 9),
      }]
    : [];

  function fmtOffset(ts: number) {
    if (!Number.isFinite(ts)) return '—';
    const s = Math.round((ts - sessionStart) / 1000);
    if (s < 60) return `+${s}s`;
    return `+${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s`;
  }

  function getEventHoverText(event: PrimaryTimelineEvent) {
    const summary = event.type === 'pageview'
      ? event.title || event.path || 'Unknown page'
      : event.name || event.title || event.path || (event.type === 'track' ? 'Event' : 'Click');
    const typeLabel = event.type === 'pageview' ? 'Page view' : event.type === 'track' ? 'Event' : 'Click';
    const details = [`${typeLabel}: ${summary}`, `${fmtClock(event.timestamp)} ${fmtOffset(event.timestamp)}`];

    if (event.type === 'pageview') {
      details.push(`Referrer: ${fmtReferrer(event.referrer)}`);
    } else if (event.path) {
      details.push(`Path: ${event.path}`);
    }

    return details.join('\n');
  }

  function getLabelAnchor(left: number) {
    if (left <= 10) return { transform: 'translateY(-50%)', textAlign: 'left' as const };
    if (left >= 90) return { transform: 'translate(-100%, -50%)', textAlign: 'right' as const };
    return { transform: 'translate(-50%, -50%)', textAlign: 'center' as const };
  }

  return (
    <tr>
      <td colSpan={isAllProjects ? 10 : 9} className="px-4 py-3 bg-white/[0.015]">
        <div className="max-w-[calc(100vw-14rem)]">
          {(session.userName || session.userEmail) && (
            <div className="mb-2 flex items-center gap-2 pb-2 border-b border-white/[0.06]">
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-400/10">
                <User className="h-3 w-3 text-cyan-400" />
              </div>
              <span className="text-xs font-medium text-white">{session.userName ?? 'Unknown'}</span>
              {session.userEmail && <span className="text-xs text-zinc-500">{session.userEmail}</span>}
              {session.appUserId && <span className="font-mono text-[10px] text-zinc-600">id:{session.appUserId.slice(0, 8)}</span>}
              {session.timezone && <span className="ml-auto text-[10px] text-zinc-600">{session.timezone}</span>}
            </div>
          )}
          {loading ? (
            <div className="rounded-xl border border-white/[0.06] bg-black/20 px-4 py-5 text-xs text-zinc-600">
              Loading clickstream timeline…
            </div>
          ) : !events || events.length === 0 ? (
            <p className="text-xs text-zinc-600">No events recorded for this session</p>
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-medium text-zinc-500">Clickstream timeline ({events.length} events)</p>
                {live && <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.18em] text-emerald-300">Live</span>}
              </div>
              <div className="overflow-x-auto pb-2">
                <div className="min-w-[920px] rounded-2xl border border-white/[0.06] bg-black/20 p-4">
                  <div className="relative h-[160px]">
                    <div
                      className="absolute h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-cyan-200/25 to-transparent shadow-[0_0_18px_rgba(103,232,249,0.12)]"
                      style={{ top: markerTop, left: `${trackLeft}%`, right: `${100 - trackRight}%` }}
                    />

                    {timelineGroups
                      .filter((group) => group.pageview)
                      .map((group) => {
                        const pageview = group.pageview!;
                        const pageviewLeft = primaryEventLeftById.get(pageview.id) ?? getLeftPercent(pageview.timestamp);
                        return (
                          <React.Fragment key={group.id}>
                            <div
                              className="absolute h-8 w-px bg-cyan-400/18"
                              style={{ top: markerTop, left: `calc(${pageviewLeft}% - 0.5px)` }}
                            />
                          </React.Fragment>
                        );
                      })}

                    <div className="absolute inset-x-0 top-0 h-full">
                      {labeledSourceEvents.map((event) => (
                        <div
                          key={event.id}
                          className="absolute text-center"
                          style={{ top: markerTop, left: `${event.left}%`, ...getLabelAnchor(event.left) }}
                        >
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-xs text-zinc-400 shadow-[0_0_20px_rgba(212,212,216,0.10)]">
                            →
                          </span>
                          <span className="absolute left-0 top-9 block whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">
                            Referrer
                          </span>
                          <span className="absolute left-0 top-14 block whitespace-nowrap font-mono text-[10px] text-zinc-300">
                            {event.label}
                          </span>
                        </div>
                      ))}

                      {primaryEvents.map((event) => (
                        <div
                          key={`dot-${event.id}`}
                          className="absolute -translate-x-1/2 -translate-y-1/2"
                          style={{ top: markerTop, left: `${event.left}%` }}
                        >
                          <span
                            className={`block rounded-full border ${
                              event.type === 'pageview'
                                ? 'h-3 w-3 border-cyan-300/80 bg-cyan-400 shadow-[0_0_18px_rgba(34,211,238,0.4)]'
                                : event.type === 'track'
                                ? 'h-2.5 w-2.5 border-violet-300/80 bg-violet-400 shadow-[0_0_14px_rgba(167,139,250,0.4)]'
                                : 'h-2 w-2 border-amber-300/60 bg-amber-300/80'
                            } cursor-help`}
                            title={getEventHoverText(event)}
                            aria-label={getEventHoverText(event)}
                          />
                        </div>
                      ))}

                      {labeledEvents.map((event) => (
                        <div
                          key={`label-${event.id}`}
                          className="absolute text-center"
                          style={{ top: markerTop, left: `${event.left}%`, ...getLabelAnchor(event.left) }}
                        >
                          <span
                            className={`absolute left-0 block whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.18em] ${event.type === 'pageview' ? 'text-cyan-400' : event.type === 'track' ? 'text-violet-300' : 'text-zinc-300'}`}
                            style={{ top: '-28px' }}
                          >
                            {event.type === 'pageview' ? 'Page view' : event.type === 'track' ? (event.name || 'Event') : 'Click'}
                          </span>
                          {event.type === 'pageview' && (
                            <span
                              className="absolute left-0 block w-[132px] truncate text-[10px] text-zinc-300"
                              style={{ top: '28px' }}
                              title={fmtPageLabel(event.path, event.title)}
                            >
                              {fmtPageLabel(event.path, event.title)}
                            </span>
                          )}
                          <span
                            className="absolute left-0 flex items-center gap-2 whitespace-nowrap font-mono text-[10px] text-zinc-400"
                            style={{ top: `${event.type === 'pageview' ? 44 : 30}px` }}
                          >
                            <span>{fmtClock(event.timestamp)}</span>
                            <span className="text-zinc-600">{fmtOffset(event.timestamp)}</span>
                          </span>
                        </div>
                      ))}
                    </div>

                    {timelineGroups.some((group) => !group.pageview) && (
                      <div className="absolute bottom-0 left-0 text-[10px] text-zinc-600">
                        Events before the first page view are not labeled as page views.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </td>
    </tr>
  );
}

function exportCSV(sessions: Session[]) {
  const headers = ['ID', 'Started', 'Project', 'User', 'Email', 'City', 'Country', 'Postal', 'ISP', 'Entry Page', 'Page Views', 'Duration (s)', 'Device', 'Browser', 'OS', 'Referrer'];
  const rows = sessions.map((s) => [
    s.id,
    new Date(s.startedAt).toISOString(),
    getProjectMeta(s.appId).name,
    s.userName || '',
    s.userEmail || '',
    s.city || '',
    s.country || '',
    s.postal || '',
    s.isp || '',
    s.entryPage || '',
    s.pageViews ?? 0,
    s.duration ? Math.round(s.duration / 1000) : 0,
    s.deviceType || '',
    s.browser || '',
    s.os || '',
    s.entryReferrer || '',
  ]);
  const csv = [headers, ...rows]
    .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sessions-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function getSortValue(session: Session, key: SortKey): string | number {
  switch (key) {
    case 'startedAt':
      return session.startedAt;
    case 'project':
      return getProjectMeta(session.appId).name.toLowerCase();
    case 'location':
      return [session.city, session.country, session.postal].filter(Boolean).join(' ').toLowerCase();
    case 'user':
      return (session.userName || session.userEmail || session.appUserId || session.id || '').toLowerCase();
    case 'entryPage':
      return (session.entryPage || '').toLowerCase();
    case 'pageViews':
      return session.pageViews ?? 0;
    case 'duration':
      return session.duration ?? 0;
    case 'device':
      return (session.deviceType || '').toLowerCase();
    case 'browserOs':
      return [session.browser, session.os].filter(Boolean).join(' ').toLowerCase();
  }
}

export function SessionsTable({
  sessions,
  isAllProjects = false,
}: {
  sessions: Session[];
  isAllProjects?: boolean;
}) {
  const { track } = useAnalytics();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [favicons, setFavicons] = useState<FaviconCache>({});
  const [sort, setSort] = useState<SortState>(null);

  const columns: TableColumn[] = [
    { key: 'expander', label: '', defaultWidth: 36, minWidth: 36, resizable: false, headerClassName: 'px-3' },
    { key: 'started', label: 'Started', defaultWidth: 112, sortKey: 'startedAt' },
    ...(isAllProjects ? [{ key: 'project', label: 'Project', defaultWidth: 170, sortKey: 'project' } satisfies TableColumn] : []),
    { key: 'location', label: 'Location', defaultWidth: 180, sortKey: 'location' },
    { key: 'user', label: 'User', defaultWidth: 180, sortKey: 'user' },
    { key: 'entryPage', label: 'Entry Page', defaultWidth: 200, sortKey: 'entryPage' },
    { key: 'pages', label: 'Pages', defaultWidth: 86, sortKey: 'pageViews' },
    { key: 'duration', label: 'Duration', defaultWidth: 110, sortKey: 'duration' },
    { key: 'device', label: 'Device', defaultWidth: 120, sortKey: 'device' },
    { key: 'browserOs', label: 'Browser / OS', defaultWidth: 180, sortKey: 'browserOs', headerClassName: 'last:pr-6' },
  ];
  const { activeDividerKey, dividerOffsets, getColumnWidth, totalTableWidth, startColumnResize } = useResizableTableColumns(columns);
  const sortedSessions = sort
    ? [...sessions].sort((a, b) => {
        const av = getSortValue(a, sort.key);
        const bv = getSortValue(b, sort.key);
        const result = typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' });
        return sort.direction === 'asc' ? result : -result;
      })
    : sessions;

  function toggleSort(key: SortKey) {
    setSort((current) => {
      if (current?.key === key) {
        return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { key, direction: key === 'startedAt' ? 'desc' : 'asc' };
    });
  }

  useEffect(() => {
    setFavicons(readFaviconCache());
    const unsubscribe = subscribeFaviconCache(setFavicons);
    return unsubscribe;
  }, []);

  const sessionDomainsKey = sessions
    .map((session) => getProjectMeta(session.appId).domain)
    .filter(Boolean)
    .sort()
    .join('|');

  useEffect(() => {
    if (!sessionDomainsKey) return;
    void ensureFavicons(sessionDomainsKey.split('|'));
  }, [sessionDomainsKey]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="relative top-1 text-xs text-zinc-500">{sessions.length} sessions</p>
        <button
          onClick={() => {
            track('dashboard_export_csv', { source: 'sessions', count: sortedSessions.length });
            exportCSV(sortedSessions);
          }}
          className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs text-zinc-400 transition-colors hover:border-cyan-400/20 hover:text-cyan-400"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>
      <ScrollShadow axes="horizontal" size="md" className="rounded-xl border dashboard-card dashboard-card-quiet dashboard-card-border-only" scrollClassName="overflow-y-hidden">
      <ResizableTableFrame totalTableWidth={totalTableWidth}>
      <DataTable fixedLayout style={{ minWidth: totalTableWidth }}>
        <colgroup>
          {columns.map((column) => (
            <col key={column.key} style={{ width: getColumnWidth(column) }} />
          ))}
        </colgroup>
        <DataTableHead>
          <DataTableHeaderRow>
            {columns.map((column) => (
              <DataTableHeaderCell key={column.key} className={column.headerClassName}>
                {column.sortKey ? (
                  <button
                    type="button"
                    onClick={() => toggleSort(column.sortKey!)}
                    className="flex w-full items-center gap-1 truncate text-left transition-colors hover:text-zinc-300"
                  >
                    <span className="truncate">{column.label}</span>
                    {sort?.key === column.sortKey && (
                      <span className="shrink-0 text-cyan-300">{sort.direction === 'asc' ? '↑' : '↓'}</span>
                    )}
                  </button>
                ) : (
                  column.label
                )}
              </DataTableHeaderCell>
            ))}
          </DataTableHeaderRow>
        </DataTableHead>
        <tbody className="divide-y divide-white/[0.04]">
          {sessions.length === 0 ? (
            <tr><td colSpan={isAllProjects ? 10 : 9} className="pl-6 py-6 text-sm text-zinc-600">No sessions yet</td></tr>
          ) : sortedSessions.map((s) => (
            <React.Fragment key={s.id}>
              <tr
                className="cursor-pointer transition-colors hover:bg-white/[0.02] [&>td]:align-top"
                onClick={() => setExpanded(expanded === s.id ? null : s.id)}
              >
                <td className="border-r border-white/[0.025] pl-3 pr-0 py-3 text-zinc-600 last:border-r-0">
                  {expanded === s.id ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                </td>
                <td className="border-r border-white/[0.025] pr-6 px-4 py-3 text-zinc-500 whitespace-nowrap last:border-r-0">
                  <div className="flex items-center gap-2">
                    {isLiveSession(s) && (
                      <span className="relative flex h-1.5 w-1.5 shrink-0">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="text-zinc-300">{timeAgo(s.startedAt)}</div>
                      {s.lastActivityAt && s.lastActivityAt !== s.startedAt && (
                        <div className="text-[10px] text-zinc-600">
                          last: {timeAgo(s.lastActivityAt)}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                {isAllProjects && (
                  <td className="border-r border-white/[0.025] px-4 py-3 text-xs last:border-r-0">
                    <div className="flex items-center gap-2">
                      {(() => {
                        const project = getProjectMeta(s.appId);
                        const faviconSrc = project.domain ? favicons[project.domain]?.dataUrl : undefined;
                        return faviconSrc ? (
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-[5px] ring-1 ring-white/10">
                            <img src={faviconSrc} alt="" className="h-full w-full object-cover" />
                          </span>
                        ) : (
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] ring-1 ring-white/10">
                            <span className={`h-2 w-2 rounded-full ${dotColor[project.color] ?? 'bg-zinc-400'}`} />
                          </span>
                        );
                      })()}
                      <div className="text-zinc-300">{getProjectMeta(s.appId).name}</div>
                    </div>
                    <div className="pl-6 text-zinc-600">{getProjectMeta(s.appId).domain || '—'}</div>
                  </td>
                )}
                <td className="border-r border-white/[0.025] px-4 py-3 last:border-r-0">
                  <div className="flex items-center gap-1.5 text-sm text-zinc-300">
                    <CountryFlag code={s.country} />
                    <span>{[s.city, s.country].filter(Boolean).join(', ') || '—'}</span>
                  </div>
                  {s.postal && <div className="text-zinc-600">{s.postal}</div>}
                  {fmtIsp(s.isp) && <div className="text-zinc-600 truncate max-w-[140px]" title={s.isp}>{fmtIsp(s.isp)}</div>}
                </td>
                <td className="border-r border-white/[0.025] px-4 py-3 text-xs max-w-[160px] last:border-r-0">
                  {s.userName || s.userEmail ? (
                    <div className="flex items-center gap-1.5">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-400/10">
                        <User className="h-3 w-3 text-cyan-400" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-zinc-300">{s.userName ?? s.userEmail}</div>
                        {s.userName && s.userEmail && <div className="truncate text-zinc-600">{s.userEmail}</div>}
                      </div>
                    </div>
                  ) : (
                    <AnonymousIdTooltip id={s.id} />
                  )}
                </td>
                <td className="border-r border-white/[0.025] px-4 py-3 last:border-r-0 max-w-[180px]">
                  {s.entryPageTitle ? (
                    <>
                      <div className="truncate text-xs text-zinc-300" title={s.entryPageTitle}>{s.entryPageTitle}</div>
                      <div className="truncate font-mono text-[11px] text-zinc-600" title={s.entryPage}>{s.entryPage || '—'}</div>
                    </>
                  ) : (
                    <div className="truncate font-mono text-xs text-zinc-500" title={s.entryPage}>{s.entryPage || '—'}</div>
                  )}
                </td>
                <td className="border-r border-white/[0.025] px-4 py-3 tabular-nums text-zinc-300 last:border-r-0">{s.pageViews ?? 0}</td>
                <td className="border-r border-white/[0.025] px-4 py-3 font-mono text-xs tabular-nums text-zinc-400 last:border-r-0">{fmtDuration(s.duration)}</td>
                <td className="border-r border-white/[0.025] px-4 py-3 text-zinc-400 capitalize last:border-r-0">{s.deviceType ?? '—'}</td>
                <td
                  className="border-r border-white/[0.025] px-4 py-3 text-sm text-zinc-400 last:border-r-0"
                  title={s.requestUserAgent || s.userAgent || undefined}
                >
                  <div className="flex items-center gap-2">
                    {s.isAutomated && (
                      <span
                        className={joinClasses(
                          'inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                          TRAFFIC_BADGE_CLASS[s.trafficType ?? ''] ?? 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
                        )}
                      >
                        <Bot className="h-3 w-3" />
                        {s.trafficName || (s.trafficType ? s.trafficType.charAt(0).toUpperCase() + s.trafficType.slice(1) : 'Bot')}
                      </span>
                    )}
                    <span className="truncate">{[s.browser, s.os].filter(Boolean).join(' / ') || '—'}</span>
                  </div>
                </td>
              </tr>
              {expanded === s.id && (
                <ClickstreamDrawer key={`cs-${s.id}`} session={s} isAllProjects={isAllProjects} />
              )}
            </React.Fragment>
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
  );
}
