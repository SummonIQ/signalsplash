'use client';

import { ChevronDown } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import { useSession } from '@/lib/auth/client';
import { APPS, APPS_WITH_ALL, type AppConfig, type Timeframe } from '@/lib/dashboard/apps';
import { timeframeToRange } from '@/lib/dashboard/params';
import { useSwitchApp } from '@/lib/dashboard/use-switch-app';
import {
  ensureFavicons,
  readFaviconCache,
  subscribeFaviconCache,
  type FaviconCache,
} from '@/lib/favicons';
import { ScrollShadow } from '@/components/scroll-shadow';

interface ProjectPreference {
  appId: string;
  displayName: string | null;
  deletedAt: string | null;
}

const PROJECT_PREFERENCE_EVENT = 'signalsplash:project-preference';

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

const healthOrbClass: Record<AppConfig['health'], string> = {
  healthy: 'bg-emerald-400 shadow-lg shadow-emerald-400/40',
  degraded: 'bg-rose-400 shadow-lg shadow-rose-400/40 animate-pulse',
  mixed: 'bg-amber-300 shadow-lg shadow-amber-300/40',
};

const healthOrbIdle = 'bg-zinc-500 shadow-lg shadow-zinc-500/30';

const HEALTHY_WINDOW_MS = 24 * 60 * 60 * 1000;
const MIXED_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function healthFromLastSeen(lastSeen: number | null, now: number): AppConfig['health'] | 'idle' {
  if (lastSeen == null) return 'idle';
  const age = now - lastSeen;
  if (age <= HEALTHY_WINDOW_MS) return 'healthy';
  if (age <= MIXED_WINDOW_MS) return 'mixed';
  return 'degraded';
}

function healthTitle(lastSeen: number | null, now: number): string {
  if (lastSeen == null) return 'No events recorded yet';
  const age = Math.max(0, now - lastSeen);
  const mins = Math.round(age / 60_000);
  if (mins < 1) return 'Last event: just now';
  if (mins < 60) return `Last event: ${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `Last event: ${hours}h ago`;
  const days = Math.round(hours / 24);
  return `Last event: ${days}d ago`;
}

function buildSparkPath(values: number[], width: number, height: number) {
  if (values.length === 0) return '';
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = Math.max(max - min, 1);

  const points = values.map((value, index) => {
    const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * width;
    const y = height - ((value - min) / range) * (height - 8) - 4;
    return { x, y };
  });

  if (points.length === 1) {
    return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  }

  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let index = 1; index < points.length - 1; index += 1) {
    const midpointX = (points[index].x + points[index + 1].x) / 2;
    const midpointY = (points[index].y + points[index + 1].y) / 2;
    path += ` Q ${points[index].x.toFixed(2)} ${points[index].y.toFixed(2)} ${midpointX.toFixed(2)} ${midpointY.toFixed(2)}`;
  }

  const lastPoint = points[points.length - 1];
  path += ` T ${lastPoint.x.toFixed(2)} ${lastPoint.y.toFixed(2)}`;
  return path;
}

function SelectorSparkline({
  values,
  color,
}: {
  values: number[];
  color: string;
}) {
  const path = useMemo(() => buildSparkPath(values, 288, 52), [values]);

  if (!path) return null;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl">
      <svg
        viewBox="0 0 288 52"
        className="h-full w-full opacity-10"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function FaviconBadge({
  app,
  faviconSrc,
  variant = 'list',
}: {
  app: AppConfig;
  faviconSrc?: string;
  variant?: 'trigger' | 'list';
}) {
  if (faviconSrc) {
    return (
      <span className={`${variant === 'trigger' ? 'self-start mt-0.5' : 'mt-0.5'} flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-md ring-1 ring-white/10`}>
        <img src={faviconSrc} alt="" className="h-full w-full object-cover" />
      </span>
    );
  }

  return (
    <span className={`${variant === 'trigger' ? 'self-start mt-0.5' : 'mt-0.5'} flex h-4 w-4 shrink-0 items-center justify-center rounded-md ring-1 ring-white/10`}>
      <span
        className={`h-2 w-2 rounded-full ${dotColor[app.color] ?? 'bg-zinc-400'}`}
      />
    </span>
  );
}

export function AppSelector({
  currentAppId,
  className = '',
  menuClassName = '',
}: {
  currentAppId: string;
  className?: string;
  menuClassName?: string;
}) {
  const switchApp = useSwitchApp();
  const { data: session, isPending } = useSession();
  const [open, setOpen] = useState(false);
  const [sparkData, setSparkData] = useState<Record<string, number[]>>({});
  const [favicons, setFavicons] = useState<FaviconCache>({});
  const [projectPreferences, setProjectPreferences] = useState<Record<string, ProjectPreference>>({});
  const [lastSeen, setLastSeen] = useState<Record<string, number | null>>({});
  const [healthFetchedAt, setHealthFetchedAt] = useState<number>(Date.now());
  const ref = useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams();
  const activeProjectCount = APPS.filter((app) => !projectPreferences[app.id]?.deletedAt).length;
  const displayApps = useMemo(
    () => APPS_WITH_ALL
      .filter((app) => app.id === '__all__' || !projectPreferences[app.id]?.deletedAt)
      .map((app) => {
        const preference = projectPreferences[app.id];
        if (app.id === '__all__') {
          return {
            ...app,
            domains: [`signalsplash.com + ${Math.max(activeProjectCount - 1, 0)} more`],
          };
        }
        return preference?.displayName ? { ...app, name: preference.displayName } : app;
      }),
    [activeProjectCount, projectPreferences],
  );
  const currentApp = displayApps.find((app) => app.id === currentAppId) ?? displayApps[0];
  const currentTf = (searchParams.get('tf') as Timeframe | null) ?? '7d';
  const sortedApps = useMemo(() => {
    const allProjects = displayApps.find((app) => app.id === '__all__');
    const projects = displayApps
      .filter((app) => app.id !== '__all__')
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name));

    return allProjects ? [allProjects, ...projects] : projects;
  }, [displayApps]);
  useEffect(() => {
    setFavicons(readFaviconCache());
    const unsubscribe = subscribeFaviconCache(setFavicons);
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (isPending || !session?.user) return;
    const domains = APPS_WITH_ALL
      .filter((app) => app.id !== '__all__' && app.domains[0])
      .map((app) => app.domains[0]);
    void ensureFavicons(domains);
  }, [isPending, session?.user]);

  useEffect(() => {
    function handleProjectPreference(event: Event) {
      const preference = (event as CustomEvent<ProjectPreference>).detail;
      if (!preference?.appId) return;
      setProjectPreferences((current) => ({
        ...current,
        [preference.appId]: preference,
      }));
    }

    window.addEventListener(PROJECT_PREFERENCE_EVENT, handleProjectPreference);
    return () => {
      window.removeEventListener(PROJECT_PREFERENCE_EVENT, handleProjectPreference);
    };
  }, []);

  useEffect(() => {
    if (isPending || !session?.user) return;
    let cancelled = false;

    fetch('/api/project-preferences')
      .then((res) => res.json())
      .then((data: { preferences?: ProjectPreference[] }) => {
        if (cancelled || !Array.isArray(data.preferences)) return;
        setProjectPreferences(
          Object.fromEntries(data.preferences.map((preference) => [preference.appId, preference])),
        );
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isPending, session?.user]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch('/api/app-health')
      .then((res) => res.json())
      .then((data: { lastSeen?: Record<string, number | null>; now?: number }) => {
        if (cancelled || !data?.lastSeen) return;
        setLastSeen(data.lastSeen);
        setHealthFetchedAt(typeof data.now === 'number' ? data.now : Date.now());
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (isPending || !session?.user) return;

    const { from, to } = timeframeToRange(currentTf);
    const params = new URLSearchParams({ type: 'daily' });
    if (from) params.set('from', String(from));
    if (to) params.set('to', String(to));

    let cancelled = false;

    fetch(`/api/aggregate?${params.toString()}`)
      .then((res) => res.json())
      .then((rows: Array<Record<string, unknown>>) => {
        if (cancelled || !Array.isArray(rows)) return;

        const next: Record<string, number[]> = {};
        for (const app of APPS_WITH_ALL) {
          next[app.id] =
            app.id === '__all__'
              ? rows.map((row) => Number(row.total ?? 0))
              : rows.map((row) => Number(row[app.id] ?? 0));
        }
        setSparkData(next);
      })
      .catch(() => {
        if (!cancelled) setSparkData({});
      });

    return () => {
      cancelled = true;
    };
  }, [currentTf, isPending, open, session?.user]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((openNow) => !openNow)}
        className={`flex w-full items-center gap-3 rounded-lg border border-x-0 border-t-zinc-700/75 border-b-zinc-950/80 bg-gradient-to-br from-zinc-800/80 via-zinc-900/80 to-zinc-950/80 px-3 py-1.5 text-left text-sm text-zinc-300 shadow-xl backdrop-blur-md transition-colors hover:from-zinc-800 hover:via-zinc-900 hover:to-zinc-950 ${className}`.trim()}
      >
        <FaviconBadge
          app={currentApp}
          faviconSrc={currentApp.domains[0] ? favicons[currentApp.domains[0]]?.dataUrl : undefined}
          variant="trigger"
        />
        <span className="min-w-0 flex-1 text-left">
          <span className="block truncate text-sm font-medium text-white">{currentApp.name}</span>
          <span className="mt-0.5 block truncate text-xs text-zinc-500">
            {currentApp.id === '__all__' ? `${APPS.length} projects` : currentApp.domains.join(' · ')}
          </span>
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
      </button>

      {open && (
        <div
          className={`absolute left-0 top-full z-50 mt-1 w-72 overflow-hidden rounded-lg border border-x-0 border-t-zinc-700/75 border-b-zinc-950/80 bg-transparent shadow-2xl shadow-black/60 backdrop-blur-3xl ${menuClassName}`.trim()}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-zinc-800/35 via-zinc-900/25 to-zinc-950/35"
          />
          <ScrollShadow
            axes="vertical"
            size="sm"
            intensity={0.8}
            fadeDistance={52}
            className="relative z-10"
            scrollClassName="max-h-[min(28rem,calc(100vh-10rem))] overflow-x-hidden"
          >
            {sortedApps.map((app: AppConfig, index) => (
              <button
                key={app.id}
                onClick={() => { switchApp(app.id); setOpen(false); }}
                className={`relative flex w-full items-start gap-3 overflow-hidden px-3 py-2.5 text-left text-sm transition-colors hover:bg-white/5 focus-visible:bg-white/5 ${
                  index > 0 ? 'border-t border-black/30' : ''
                } ${
                  app.id === currentAppId ? 'bg-cyan-400/10 text-white' : 'text-zinc-400'
                }`}
              >
                <SelectorSparkline
                  values={sparkData[app.id] ?? []}
                  color={
                    app.color === 'cyan' ? '#22d3ee' :
                    app.color === 'emerald' ? '#34d399' :
                    app.color === 'violet' ? '#a78bfa' :
                    app.color === 'amber' ? '#fbbf24' :
                    app.color === 'rose' ? '#fb7185' :
                    app.color === 'blue' ? '#60a5fa' :
                    app.color === 'pink' ? '#f472b6' :
                    '#a1a1aa'
                  }
                />
                <FaviconBadge app={app} faviconSrc={app.domains[0] ? favicons[app.domains[0]]?.dataUrl : undefined} />
                <span className="relative z-10 min-w-0 flex-1">
                  <span
                    className="block truncate"
                    style={{ textShadow: '0 1px 0 var(--text-shadow-background)' }}
                  >
                    {app.name}
                  </span>
                  <span
                    className="mt-0.5 block truncate text-xs text-zinc-600"
                    style={{ textShadow: '0 1px 0 var(--text-shadow-background)' }}
                  >
                    {app.domains.join(' · ')}
                  </span>
                </span>
                {(() => {
                  const lastSeenAt = app.id === '__all__'
                    ? Math.max(...Object.values(lastSeen).map((value) => value ?? 0), 0) || null
                    : (lastSeen[app.id] ?? null);
                  const tier = healthFromLastSeen(lastSeenAt, healthFetchedAt);
                  const orbClass = tier === 'idle' ? healthOrbIdle : healthOrbClass[tier];
                  return (
                    <span
                      className="relative z-10 mt-1 inline-flex items-center"
                      title={
                        tier === 'idle'
                          ? 'No events recorded yet'
                          : tier === 'healthy'
                            ? `${healthTitle(lastSeenAt, healthFetchedAt)} · Active within the last 24 hours`
                            : `${healthTitle(lastSeenAt, healthFetchedAt)} · No events in the last 7 days`
                      }
                    >
                      <span className={`h-2 w-2 rounded-full ${orbClass}`} />
                    </span>
                  );
                })()}
              </button>
            ))}
          </ScrollShadow>
        </div>
      )}
    </div>
  );
}
