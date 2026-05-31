'use client';

import NumberFlow from '@number-flow/react';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';

interface QueryRow {
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export function SearchQueriesWidget({ appId }: { appId: string | null }) {
  const routeParams = useParams<{ app?: string }>();
  const appSlug = routeParams?.app ?? 'all';
  const [rows, setRows] = useState<QueryRow[]>([]);
  const [siteUrl, setSiteUrl] = useState<string | null>(null);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const sitesRes = await fetch(`/api/search-console/sites${appId ? `?app=${encodeURIComponent(appId)}` : ''}`);
        const sitesData = await sitesRes.json();
        if (cancelled) return;
        if (!sitesData.connected) {
          setConnected(false);
          setLoading(false);
          return;
        }
        setConnected(true);

        const projectSites: string[] = appId
          ? [sitesData.integration?.activeSiteUrl].filter((url): url is string => Boolean(url))
          : (sitesData.integration?.projects ?? [])
              .map((p: { activeSiteUrl: string | null }) => p.activeSiteUrl)
              .filter((url: string | null): url is string => Boolean(url));

        if (projectSites.length === 0) {
          setSiteUrl(null);
          setRows([]);
          setLoading(false);
          return;
        }

        setSiteUrl(projectSites.length === 1 ? projectSites[0] : 'multi');

        const perSite = await Promise.all(projectSites.map(async (url) => {
          try {
            const res = await fetch(`/api/search-console/queries?siteUrl=${encodeURIComponent(url)}&limit=25`);
            const data = await res.json();
            return (data.rows ?? []) as QueryRow[];
          } catch {
            return [] as QueryRow[];
          }
        }));
        if (cancelled) return;

        const merged = new Map<string, { clicks: number; impressions: number; positionSum: number; samples: number }>();
        for (const list of perSite) {
          for (const row of list) {
            const existing = merged.get(row.query) ?? { clicks: 0, impressions: 0, positionSum: 0, samples: 0 };
            existing.clicks += row.clicks;
            existing.impressions += row.impressions;
            existing.positionSum += row.position * (row.impressions || 1);
            existing.samples += row.impressions || 1;
            merged.set(row.query, existing);
          }
        }
        const aggregated: QueryRow[] = [...merged.entries()]
          .map(([query, agg]) => ({
            query,
            clicks: agg.clicks,
            impressions: agg.impressions,
            ctr: agg.impressions ? agg.clicks / agg.impressions : 0,
            position: agg.samples ? agg.positionSum / agg.samples : 0,
          }))
          .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
          .slice(0, 10);
        setRows(aggregated);
      } catch {
        if (!cancelled) setRows([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [appId]);

  if (loading) {
    return <p className="py-8 text-center text-sm text-zinc-600">Loading…</p>;
  }

  if (connected === false) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
        <Search className="h-5 w-5 text-zinc-600" />
        <p className="text-sm text-zinc-500">Connect Google Search Console to see search queries.</p>
        <a href="/api/search-console/connect" className="text-xs text-cyan-400 hover:text-cyan-300">Connect →</a>
      </div>
    );
  }

  if (!siteUrl) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
        <p className="text-sm text-zinc-500">No GSC property linked for this app.</p>
        <a href={`/${appSlug}/searches`} className="text-xs text-cyan-400 hover:text-cyan-300">Configure →</a>
      </div>
    );
  }

  if (rows.length === 0) {
    return <p className="py-8 text-center text-sm text-zinc-600">No search queries yet.</p>;
  }

  const totalClicks = rows.reduce((sum, r) => sum + r.clicks, 0);
  const totalImpressions = rows.reduce((sum, r) => sum + r.impressions, 0);
  const avgPosition = rows.reduce((sum, r) => sum + r.position, 0) / rows.length;

  return (
    <div className="flex h-full flex-col">
      <div className="grid grid-cols-3 gap-2 border-b border-white/[0.06] px-4 py-3 text-center">
        <Stat label="Clicks" value={totalClicks} />
        <Stat label="Impressions" value={totalImpressions} />
        <Stat label="Avg Position" value={Math.round(avgPosition * 10) / 10} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} />
      </div>
      <ul className="divide-y divide-white/[0.04]">
        {rows.slice(0, 8).map((row) => (
          <li key={row.query} className="flex items-center justify-between gap-3 px-4 py-2">
            <p className="min-w-0 truncate text-sm text-zinc-200">{row.query}</p>
            <div className="shrink-0 text-right leading-tight">
              <p className="font-mono text-xs text-zinc-300">
                <NumberFlow value={row.clicks} /> <span className="text-zinc-500">clk</span> ·{' '}
                <NumberFlow value={row.impressions} /> <span className="text-zinc-500">imp</span>
              </p>
              <p className="font-mono text-[11px] text-zinc-500">
                CTR <NumberFlow value={Math.round(row.ctr * 1000) / 10} format={{ maximumFractionDigits: 1 }} suffix="%" /> · pos <NumberFlow value={Math.round(row.position * 10) / 10} format={{ maximumFractionDigits: 1 }} />
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Stat({ label, value, format }: { label: string; value: number; format?: React.ComponentProps<typeof NumberFlow>['format'] }) {
  return (
    <div className="leading-tight">
      <p className="font-mono text-base font-semibold text-white tabular-nums">
        <NumberFlow value={value} format={format} />
      </p>
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">{label}</p>
    </div>
  );
}
