'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, CirclePlus, Copy, ExternalLink, Loader2, Search, ShieldAlert, Unplug } from 'lucide-react';
import { DashboardPage } from '@/components/dashboard-page';
import { ScrollShadow } from '@/components/scroll-shadow';
import {
  ResizableTableDividerOverlay,
  ResizableTableFrame,
  useResizableTableColumns,
} from '@/components/use-resizable-table-columns';
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableHeaderRow,
  DataTableRow,
} from '@/components/data-table';
import type { SearchQueryRow } from '@/lib/search-console/client';
import { APP_MAP } from '@/lib/dashboard/apps';
import { ensureFavicons, readFaviconCache, subscribeFaviconCache } from '@/lib/favicons';

type Site = { siteUrl: string; permissionLevel: string };
type DomainIntegration = {
  domain: string;
  integrated: boolean;
  verified: boolean;
  property: string | null;
  permissionLevel: string | null;
  verificationToken: string | null;
  verificationRecordName: string | null;
  verificationMethod: 'DNS_TXT';
};
type IntegrationState = {
  status: 'disconnected' | 'healthy' | 'partial' | 'missing';
  canManageProperties: boolean;
  canManageVerification: boolean;
  activeSiteUrl: string | null;
  domains: DomainIntegration[];
  projects: {
    appId: string;
    name: string;
    status: 'healthy' | 'partial' | 'missing';
    activeSiteUrl: string | null;
    domains: DomainIntegration[];
  }[];
};

type PendingVerificationDomain = DomainIntegration & {
  projectName: string;
};

const ALL_APPS_ID = '__all__';

const projectDotColor: Record<string, string> = {
  cyan: 'bg-cyan-400',
  emerald: 'bg-emerald-400',
  violet: 'bg-violet-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
  blue: 'bg-blue-400',
  pink: 'bg-pink-400',
  zinc: 'bg-zinc-400',
};

function formatCtr(n: number) {
  return (n * 100).toFixed(1) + '%';
}

function formatPos(n: number) {
  return n.toFixed(1);
}

function sameStringArray(a: string[], b: string[]) {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function statusLabel(status: IntegrationState['status']) {
  if (status === 'healthy') return 'Integrated';
  if (status === 'partial') return 'Verification required';
  if (status === 'missing') return 'Verification required';
  return 'Disconnected';
}

function statusTone(status: IntegrationState['status']) {
  if (status === 'healthy') return 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300';
  if (status === 'partial') return 'border-amber-500/20 bg-amber-500/10 text-amber-300';
  if (status === 'missing') return 'border-amber-500/20 bg-amber-500/10 text-amber-300';
  return 'border-white/[0.08] bg-white/[0.03] text-zinc-400';
}

function cardGlow(status?: IntegrationState['status']) {
  if (status === 'healthy') return 'before:bg-[radial-gradient(circle_at_top_left,rgba(52,211,153,0.2),transparent_42%)]';
  if (status === 'partial') return 'before:bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.18),transparent_42%)]';
  if (status === 'missing') return 'before:bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.18),transparent_42%)]';
  return 'before:bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.14),transparent_42%)]';
}

function StatusIcon({ status }: { status: IntegrationState['status'] }) {
  if (status === 'healthy') return <CheckCircle2 className="h-4 w-4" />;
  if (status === 'partial') return <AlertTriangle className="h-4 w-4" />;
  if (status === 'missing') return <AlertTriangle className="h-4 w-4" />;
  return <Search className="h-4 w-4" />;
}

function getDnsHostName(domain: DomainIntegration) {
  return domain.verificationRecordName && domain.verificationRecordName !== domain.domain
    ? domain.verificationRecordName
    : '@';
}

function ProjectIdentityMark({ appId, domain, faviconSrc }: { appId: string; domain: string; faviconSrc?: string }) {
  const color = APP_MAP[appId]?.color ?? 'zinc';

  if (faviconSrc) {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-md border border-white/[0.08] bg-white/[0.03]">
        <img src={faviconSrc} alt="" className="h-full w-full object-cover" />
      </span>
    );
  }

  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/[0.08] bg-white/[0.03]" title={domain}>
      <span className={`h-2.5 w-2.5 rounded-full ${projectDotColor[color] ?? projectDotColor.zinc}`} />
    </span>
  );
}

function mergeSearchQueryRows(rowGroups: SearchQueryRow[][], limit: number): SearchQueryRow[] {
  const merged = new Map<string, { clicks: number; impressions: number; weightedPosition: number }>();

  for (const rows of rowGroups) {
    for (const row of rows) {
      const current = merged.get(row.query) ?? { clicks: 0, impressions: 0, weightedPosition: 0 };
      current.clicks += row.clicks;
      current.impressions += row.impressions;
      current.weightedPosition += row.position * row.impressions;
      merged.set(row.query, current);
    }
  }

  return Array.from(merged.entries())
    .map(([query, row]) => ({
      query,
      clicks: row.clicks,
      impressions: row.impressions,
      ctr: row.impressions > 0 ? row.clicks / row.impressions : 0,
      position: row.impressions > 0 ? row.weightedPosition / row.impressions : 0,
    }))
    .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
    .slice(0, limit);
}

function ConnectPrompt({ error }: { error?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-400/10 ring-1 ring-cyan-400/20">
        <Search className="h-6 w-6 text-cyan-400" />
      </div>
      <h2 className="mb-2 text-lg font-semibold text-white">Connect Google Search Console</h2>
      <p className="mb-6 max-w-sm text-sm text-zinc-400">
        See what search queries drive traffic to your sites — impressions, clicks, CTR, and average position.
      </p>
      {error && (
        <p className="mb-4 rounded-lg border border-rose-500/20 bg-rose-950/30 px-4 py-2 text-sm text-rose-400">
          {error === 'oauth_denied' ? 'Authorization was denied.' : 'Something went wrong. Please try again.'}
        </p>
      )}
      <button
        type="button"
        onClick={() => {
          const popup = window.open(
            '/api/search-console/connect?popup=1',
            'signalsplash-gsc-connect',
            'popup=yes,width=640,height=760,resizable=yes,scrollbars=yes',
          );
          if (!popup) {
            window.location.href = '/api/search-console/connect';
          }
        }}
        className="flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-medium text-black transition-colors hover:bg-cyan-400"
      >
        Connect Google Search Console
      </button>
    </div>
  );
}

function QueryTable({ rows, loading = false }: { rows: SearchQueryRow[]; loading?: boolean }) {
  const maxClicks = Math.max(...rows.map((r) => r.clicks), 1);
  const columns = [
    { key: 'query', label: 'Query', defaultWidth: 360, minWidth: 220 },
    { key: 'clicks', label: 'Clicks', defaultWidth: 120, minWidth: 96 },
    { key: 'impressions', label: 'Impressions', defaultWidth: 140, minWidth: 112 },
    { key: 'ctr', label: 'CTR', defaultWidth: 100, minWidth: 88 },
    { key: 'position', label: 'Position', defaultWidth: 110, minWidth: 88 },
  ];
  const { activeDividerKey, dividerOffsets, getColumnWidth, totalTableWidth, startColumnResize } = useResizableTableColumns(columns);

  return (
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
            {columns.map((column, index) => (
              <DataTableHeaderCell
                key={column.key}
                align={index === 0 ? 'left' : 'right'}
              >
                {column.label}
              </DataTableHeaderCell>
            ))}
          </DataTableHeaderRow>
        </DataTableHead>
        <DataTableBody>
          {loading ? (
            <tr>
              <td colSpan={columns.length} className="px-6 py-6 text-sm text-zinc-500">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                  Loading searches...
                </span>
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-6 py-8 text-center text-sm text-zinc-600">
                No search data for this period.
              </td>
            </tr>
          ) : rows.map((row, i) => (
            <DataTableRow key={i} className="[&>td]:align-top">
              <DataTableCell>
                <div className="flex flex-col gap-1">
                  <span className="font-mono text-zinc-200">{row.query}</span>
                </div>
              </DataTableCell>
              <DataTableCell align="right" className="tabular-nums text-white">{row.clicks.toLocaleString()}</DataTableCell>
              <DataTableCell align="right" className="tabular-nums text-zinc-400">{row.impressions.toLocaleString()}</DataTableCell>
              <DataTableCell align="right" className="tabular-nums text-zinc-400">{formatCtr(row.ctr)}</DataTableCell>
              <DataTableCell align="right" className="tabular-nums text-zinc-400">{formatPos(row.position)}</DataTableCell>
            </DataTableRow>
          ))}
        </DataTableBody>
      </DataTable>
      <ResizableTableDividerOverlay
        activeDividerKey={activeDividerKey}
        columns={columns}
        dividerOffsets={dividerOffsets}
        startColumnResize={startColumnResize}
      />
      </ResizableTableFrame>
    </ScrollShadow>
  );
}

function PageCard({
  children,
  glow,
  className = '',
}: {
  children: React.ReactNode;
  glow?: IntegrationState['status'] | 'cyan' | 'violet' | 'emerald';
  className?: string;
}) {
  const glowClass =
    glow === 'violet' ? 'dashboard-card-violet' :
    glow === 'emerald' || glow === 'healthy' ? 'dashboard-card-emerald' :
    glow === 'partial' || glow === 'missing' ? 'dashboard-card-amber' :
    'dashboard-card-cyan';

  return (
    <div className={`rounded-xl border dashboard-card ${glowClass} ${className}`}>
      <div className="relative">{children}</div>
    </div>
  );
}

function PageCardHeader({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`border-b border-white/[0.06] px-6 py-4 ${className}`}>{children}</div>;
}

function PageCardBody({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`px-6 py-5 ${className}`}>{children}</div>;
}

function PageCardFooter({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`border-t border-white/[0.06] px-6 py-4 ${className}`}>{children}</div>;
}

function ProviderStep({
  provider,
  detail,
  href,
}: {
  provider: string;
  detail: string;
  href?: string;
}) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-black/20 p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-zinc-400">{provider}</p>
        {href && (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-200"
          >
            Open <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
      <p className="mt-2 text-xs leading-5 text-zinc-400">{detail}</p>
    </div>
  );
}

export default function SearchPageClient() {
  const searchParams = useSearchParams();
  const routeParams = useParams<{ app: string }>();
  const router = useRouter();
  const slug = routeParams?.app;
  const currentAppId = slug === 'all' ? ALL_APPS_ID : slug;
  const [sites, setSites] = useState<Site[]>([]);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [integration, setIntegration] = useState<IntegrationState | null>(null);
  const [appName, setAppName] = useState('All Projects');
  const [selectedSite, setSelectedSite] = useState<string>('');
  const [selectedSites, setSelectedSites] = useState<string[]>([]);
  const [rows, setRows] = useState<SearchQueryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [mutatingSiteUrl, setMutatingSiteUrl] = useState<string | null>(null);
  const [verifyingDomain, setVerifyingDomain] = useState<string | null>(null);
  const [repairError, setRepairError] = useState<string | null>(null);
  const [sitesError, setSitesError] = useState<string | null>(null);
  const [favicons, setFavicons] = useState<Record<string, string>>({});

  const justConnected = searchParams.get('connected') === '1';
  const error = searchParams.get('error') ?? undefined;
  const searchAppId = currentAppId && currentAppId !== ALL_APPS_ID ? currentAppId : undefined;
  const isAllProjectsView = !searchAppId;
  const availableDomains = integration?.domains.filter((domain) => domain.integrated && domain.property) ?? [];
  const healthProjects = integration
    ? integration.projects
      .map((project) => ({
        ...project,
        domains: isAllProjectsView && availableDomains.length > 0
          ? project.domains.filter((domain) => domain.integrated && domain.property)
          : project.domains,
      }))
      .filter((project) => project.domains.length > 0)
    : [];
  const connectedProjectItems = healthProjects.flatMap((project) =>
    project.domains.map((domain) => ({
      project,
      domain,
    })),
  ).sort((a, b) =>
    a.project.name.localeCompare(b.project.name, undefined, { sensitivity: 'base' })
    || a.domain.domain.localeCompare(b.domain.domain, undefined, { sensitivity: 'base' }),
  );
  const connectedDomains = Array.from(new Set(connectedProjectItems.map((item) => item.domain.domain))).sort();
  const connectedDomainsKey = connectedDomains.join('\u0000');
  const integratedPropertyValues = Array.from(
    new Set(
      connectedProjectItems
        .map((item) => item.domain.property)
        .filter((property): property is string => Boolean(property)),
    ),
  );
  const integratedPropertyValuesKey = integratedPropertyValues.join('\u0000');
  const selectedPropertyValues = isAllProjectsView
    ? selectedSites.filter((property) => integratedPropertyValues.includes(property))
    : selectedSite
      ? [selectedSite]
      : [];
  const selectedPropertyValuesKey = selectedPropertyValues.join('\u0000');
  const unverifiedDomains: PendingVerificationDomain[] = integration
    ? integration.projects.flatMap((project) =>
        project.domains
          .filter((domain) => !domain.verified)
          .map((domain) => ({ ...domain, projectName: project.name })),
      )
    : [];
  const topClickRow = rows.length > 0
    ? rows.reduce((best, row) => row.clicks > best.clicks ? row : best, rows[0])
    : null;
  const topImpressionRow = rows.length > 0
    ? rows.reduce((best, row) => row.impressions > best.impressions ? row : best, rows[0])
    : null;
  const topCtrRow = rows.length > 0
    ? rows.reduce((best, row) => row.ctr > best.ctr ? row : best, rows[0])
    : null;
  const bestPositionRow = rows.length > 0
    ? rows.reduce((best, row) => row.position < best.position ? row : best, rows[0])
    : null;
  const queryInsightCards = [
    topClickRow && {
      label: 'Most Searched',
      value: topClickRow.query,
      detail: `${topClickRow.clicks.toLocaleString()} clicks`,
      color: 'text-cyan-400',
      glow: 'cyan' as const,
    },
    topImpressionRow && {
      label: 'Most Impressions',
      value: topImpressionRow.query,
      detail: `${topImpressionRow.impressions.toLocaleString()} impressions`,
      color: 'text-violet-400',
      glow: 'violet' as const,
    },
    topCtrRow && {
      label: 'Best CTR',
      value: topCtrRow.query,
      detail: `${formatCtr(topCtrRow.ctr)} CTR`,
      color: 'text-emerald-400',
      glow: 'emerald' as const,
    },
    bestPositionRow && {
      label: 'Best Position',
      value: bestPositionRow.query,
      detail: `Avg position ${formatPos(bestPositionRow.position)}`,
      color: 'text-amber-300',
      glow: 'partial' as const,
    },
  ].filter(Boolean) as Array<{
    label: string;
    value: string;
    detail: string;
    color: string;
    glow: IntegrationState['status'] | 'cyan' | 'violet' | 'emerald';
  }>;
  const allIntegratedPropertiesSelected = isAllProjectsView
    && integratedPropertyValues.length > 0
    && selectedPropertyValues.length === integratedPropertyValues.length;
  const queryOverlayMessage = selectedPropertyValues.length === 0
    ? integration?.status === 'disconnected'
      ? 'Connect Google Search Console to unlock search query data.'
      : integration?.status === 'missing'
        ? 'Add a Search Console property before search queries can populate.'
        : integration?.status === 'partial'
          ? isAllProjectsView
            ? 'Select at least one integrated site to filter search queries.'
            : 'Select an integrated domain to view search queries.'
          : isAllProjectsView
            ? 'Select at least one connected site to filter search queries.'
            : 'Choose an integrated domain to view search queries.'
    : null;

  const handlePropertySelection = useCallback((property: string) => {
    if (isAllProjectsView) {
      setSelectedSites((current) =>
        current.includes(property)
          ? current.filter((item) => item !== property)
          : [...current, property],
      );
      return;
    }

    setSelectedSite(property);
  }, [isAllProjectsView]);

  const openConnectPopup = useCallback(() => {
    const popup = window.open(
      '/api/search-console/connect?popup=1',
      'signalsplash-gsc-connect',
      'popup=yes,width=640,height=760,resizable=yes,scrollbars=yes',
    );

    if (!popup) {
      window.location.href = '/api/search-console/connect';
      return;
    }

    popup.focus();
  }, []);

  const handleCopy = async (value: string) => {
    if (!value) return;
    await navigator.clipboard.writeText(value).catch(() => undefined);
  };

  const loadSites = useCallback(() => {
    setRepairError(null);
    setSitesError(null);

    return fetch(`/api/search-console/sites${searchAppId ? `?app=${encodeURIComponent(searchAppId)}` : ''}`)
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
          throw new Error(data.error ?? 'Unable to load Search Console properties.');
        }
        return data;
      })
      .then((data) => {
        setAppName(data.app?.name ?? 'All Projects');
        setIntegration(data.integration ?? null);

        if (data.connected === false) {
          setConnected(false);
          setSelectedSite('');
          setSelectedSites([]);
          setSites([]);
          setRows([]);
        } else {
          setConnected(true);
          setSites(data.sites ?? []);
          if (!searchAppId) {
            setSelectedSites([]);
          }
          const integratedDomains = data.integration?.domains?.filter((domain: DomainIntegration) => domain.integrated && domain.property) ?? [];
          setSelectedSite(searchAppId ? data.integration?.activeSiteUrl ?? integratedDomains[0]?.property ?? '' : '');
        }
      })
      .catch((error: Error) => {
        setConnected(true);
        setIntegration(null);
        setSites([]);
        setSelectedSite('');
        setSelectedSites([]);
        setRows([]);
        setSitesError(error.message);
      });
  }, [searchAppId]);

  useEffect(() => {
    loadSites();
  }, [loadSites]);

  useEffect(() => {
    if (!isAllProjectsView) {
      if (selectedSites.length > 0) setSelectedSites([]);
      return;
    }

    const next = selectedSites.filter((property) => integratedPropertyValues.includes(property));
    const resolvedSelection = selectedSites.length === 0 || (next.length === 0 && integratedPropertyValues.length > 0)
      ? integratedPropertyValues
      : next;

    if (!sameStringArray(selectedSites, resolvedSelection)) {
      setSelectedSites(resolvedSelection);
    }
  }, [integratedPropertyValuesKey, isAllProjectsView, selectedSites]);

  useEffect(() => {
    const apply = (cache: Record<string, { dataUrl: string; fetchedAt: number }>) => {
      const next: Record<string, string> = {};
      for (const [domain, entry] of Object.entries(cache)) {
        if (entry.dataUrl) next[domain] = entry.dataUrl;
      }
      setFavicons(next);
    };
    apply(readFaviconCache());
    return subscribeFaviconCache(apply);
  }, []);

  useEffect(() => {
    if (connectedDomains.length === 0) return;
    void ensureFavicons(connectedDomains);
  }, [connectedDomainsKey]);

  const fetchQueries = useCallback(async (siteUrls: string[]) => {
    if (siteUrls.length === 0) return;
    setLoading(true);
    try {
      if (siteUrls.length > 1) {
        const rowGroups = await Promise.all(siteUrls.map(async (property) => {
          const res = await fetch(`/api/search-console/queries?siteUrl=${encodeURIComponent(property)}&limit=100`);
          const data = await res.json();
          return (data.rows ?? []) as SearchQueryRow[];
        }));
        setRows(mergeSearchQueryRows(rowGroups, 25));
        return;
      }

      const res = await fetch(`/api/search-console/queries?siteUrl=${encodeURIComponent(siteUrls[0])}&limit=25`);
      const data = await res.json();
      setRows(data.rows ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedPropertyValues.length > 0) fetchQueries(selectedPropertyValues);
    if (selectedPropertyValues.length === 0) {
      setRows((current) => current.length === 0 ? current : []);
    }
  }, [selectedPropertyValuesKey, fetchQueries]);

  const handleDisconnect = async () => {
    setDisconnecting(true);
    await fetch('/api/search-console/disconnect', { method: 'POST' });
    setConnected(false);
    setSites([]);
    setRows([]);
    setIntegration(null);
    setSelectedSites([]);
    setDisconnecting(false);
    router.replace(`/${slug ?? 'all'}/searches`);
  };

  const handleAddProperty = async (siteUrl: string) => {
    if (!siteUrl) return;

    setMutatingSiteUrl(siteUrl);
    setRepairError(null);

    try {
      const res = await fetch('/api/search-console/property', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siteUrl }),
      });
        const data = await res.json();

        if (!res.ok) {
          if (data.code === 'scope_upgrade_required') {
          openConnectPopup();
          return;
        }

        setRepairError(data.error ?? 'Unable to repair Search Console integration.');
        return;
      }

      await loadSites();
    } finally {
      setMutatingSiteUrl(null);
    }
  };

  const handleCheckVerification = async (domain: string) => {
    if (!domain) return;

    setVerifyingDomain(domain);
    setRepairError(null);

    try {
      const res = await fetch('/api/search-console/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.code === 'scope_upgrade_required') {
          openConnectPopup();
          return;
        }

        setRepairError(data.error ?? 'Verification failed.');
        return;
      }

      await loadSites();
    } finally {
      setVerifyingDomain(null);
    }
  };

  if (connected === null) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-white/[0.04]" />
        <div className="h-64 animate-pulse rounded-xl bg-white/[0.02]" />
      </div>
    );
  }

  if (!connected) {
    return <ConnectPrompt error={error} />;
  }

  return (
    <DashboardPage
      title="Searches"
      description={`${justConnected ? '✓ Google Search Console connected — ' : ''}Google Search Console · Last 28 days`}
      actions={(
        <button
          onClick={handleDisconnect}
          disabled={disconnecting}
          className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs text-zinc-500 transition-colors hover:border-rose-500/30 hover:text-rose-400"
        >
          <Unplug className="h-3.5 w-3.5" />
          {disconnecting ? 'Disconnecting…' : 'Disconnect'}
        </button>
      )}
    >
      {sitesError && (
        <div className="rounded-xl border border-rose-500/20 bg-rose-950/20 p-5">
          <p className="text-sm font-semibold text-rose-300">Search Console properties couldn’t be loaded</p>
          <p className="mt-1 text-sm text-rose-200/80">{sitesError}</p>
          <p className="mt-3 text-xs text-rose-200/60">
            The query table can still render without property management, but add/remove controls stay hidden until the sites request succeeds.
          </p>
        </div>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        {integration && (
          <div className="space-y-3">
              <div className="dashboard-nav-list dashboard-nav-list-teal-frame divide-y divide-white/[0.06] rounded-xl">
                {connectedProjectItems.length > 0 ? connectedProjectItems.map(({ project, domain }) => {
                  const canSelectQueries = Boolean(domain.integrated && domain.property);
                  const isSelected = domain.property
                    ? isAllProjectsView
                      ? selectedSites.includes(domain.property)
                      : selectedSite === domain.property
                    : false;
                  const showActiveState = isSelected && !allIntegratedPropertiesSelected;
                  return (
                    <div
                      key={`${project.appId}-${domain.domain}`}
                      role={canSelectQueries ? 'button' : undefined}
                      tabIndex={canSelectQueries ? 0 : undefined}
                      onClick={canSelectQueries ? () => handlePropertySelection(domain.property!) : undefined}
                      onKeyDown={canSelectQueries ? (event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          handlePropertySelection(domain.property!);
                        }
                      } : undefined}
                      className={`dashboard-nav-list-item flex items-start gap-3 px-3 py-3 outline-none ${
                        canSelectQueries ? 'cursor-pointer' : ''
                      } ${showActiveState ? 'dashboard-nav-list-item-active' : ''}`}
                    >
                      <ProjectIdentityMark appId={project.appId} domain={domain.domain} faviconSrc={favicons[domain.domain]} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-zinc-200">{project.name}</p>
                        <p className="mt-0.5 truncate text-xs text-zinc-500">{domain.domain}</p>
                      </div>
                    </div>
                  );
                }) : (
                  <div className="px-3 py-3 text-sm text-zinc-500">
                    No connected properties yet.
                  </div>
                )}
              </div>
            {repairError && (
              <p className="rounded-lg border border-rose-500/20 bg-rose-950/30 px-3 py-2 text-sm text-rose-300">
                {repairError}
              </p>
            )}
          </div>
        )}

        <div className="space-y-4">
          {queryInsightCards.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {queryInsightCards.map((card) => (
                <PageCard key={card.label} glow={card.glow}>
                  <PageCardHeader className="border-b-0">
                    <p className="text-xs font-medium uppercase tracking-[0.16em] text-zinc-500">{card.label}</p>
                  </PageCardHeader>
                  <PageCardBody>
                    <p className={`truncate text-lg font-semibold ${card.color}`} title={card.value}>{card.value}</p>
                    <p className="mt-1 text-xs text-zinc-500">{card.detail}</p>
                  </PageCardBody>
                </PageCard>
              ))}
            </div>
          )}

          <PageCard glow="cyan" className={`dashboard-card-quiet ${isAllProjectsView ? 'order-1' : ''}`}>
          <PageCardHeader className="border-b-0">
            <div>
              <h2 className="text-sm font-semibold text-white">Top Searches</h2>
              <p className="mt-1 text-xs text-zinc-500">
                {isAllProjectsView
                  ? allIntegratedPropertiesSelected
                    ? 'Search performance across all selected properties.'
                    : selectedPropertyValues.length > 0
                      ? `Search performance across ${selectedPropertyValues.length} selected propert${selectedPropertyValues.length === 1 ? 'y' : 'ies'}.`
                      : 'Waiting for at least one selected property.'
                  : selectedSite
                    ? 'Search performance for the selected property.'
                    : 'Waiting for a Search Console property.'}
              </p>
            </div>
          </PageCardHeader>
          <PageCardBody className="relative min-h-[320px]">
            <QueryTable rows={rows} loading={loading} />
            {queryOverlayMessage && (
              <div className="absolute inset-0 flex items-center justify-center rounded-b-xl bg-[linear-gradient(180deg,rgba(8,8,10,0.78),rgba(8,8,10,0.9))]">
                <div className="max-w-sm px-8 py-10 text-center">
                  <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10">
                    <Search className="h-5 w-5 text-cyan-300" />
                  </div>
                  <p className="text-sm font-medium text-white">{queryOverlayMessage}</p>
                  <p className="mt-2 text-xs leading-5 text-zinc-400">
                    {isAllProjectsView
                      ? 'Use the connected sites list to filter the query results, or complete the verification tasks below.'
                      : 'Use the connected sites list to choose a property, or complete the verification tasks below.'}
                  </p>
                </div>
              </div>
            )}
          </PageCardBody>
          <PageCardFooter>
            <p className="text-xs text-zinc-500">
              Search queries update for {isAllProjectsView
                ? allIntegratedPropertiesSelected
                  ? 'all selected domain properties'
                  : selectedPropertyValues.length > 0
                    ? `${selectedPropertyValues.length} selected domain propert${selectedPropertyValues.length === 1 ? 'y' : 'ies'}`
                    : 'the filtered property set'
                : 'the selected domain property'} and reflect the last 28 days of Search Console data.
            </p>
          </PageCardFooter>
          </PageCard>
        </div>
      </div>

      {unverifiedDomains.length > 0 && (
        <PageCard glow="partial" className="dashboard-card-quiet">
          <PageCardHeader className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
              <ShieldAlert className="h-4 w-4" />
              Ownership verification required
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Verification tasks</p>
              <p className="mt-1 text-sm text-zinc-500">
                Add the TXT record for each unverified domain, then run verification from here.
              </p>
            </div>
          </PageCardHeader>
          <PageCardBody className="space-y-6">
            {unverifiedDomains.map((domain) => (
              <div key={domain.domain} className="rounded-xl border border-amber-400/15 bg-amber-400/5 p-4">
                {(() => {
                  const dnsHostName = getDnsHostName(domain);
                  return (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-white">{domain.domain}</p>
                          <p className="mt-1 text-xs text-zinc-500">{domain.projectName}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => handleCheckVerification(domain.domain)}
                            disabled={verifyingDomain === domain.domain}
                            className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/20 bg-amber-400/10 px-3 py-1.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-400/15 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {verifyingDomain === domain.domain ? 'Checking…' : 'Check verification'}
                          </button>
                          {!integration?.canManageVerification && (
                            <a
                              href="#"
                              onClick={(event) => {
                                event.preventDefault();
                                openConnectPopup();
                              }}
                              className="inline-flex items-center gap-1.5 rounded-md border border-cyan-400/20 bg-cyan-400/10 px-3 py-1.5 text-xs font-medium text-cyan-300 transition-colors hover:bg-cyan-400/15"
                            >
                              Reconnect for verification
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
                        <div className="space-y-3">
                          <div className="rounded-lg border border-white/[0.06] bg-black/20 p-3">
                            <p className="text-xs font-medium uppercase tracking-[0.18em] text-zinc-400">Do this</p>
                            <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-5 text-zinc-400">
                              <li>Open the DNS provider that controls <span className="font-mono text-zinc-200">{domain.domain}</span>.</li>
                              <li>Add a <span className="font-mono text-zinc-200">TXT</span> record.</li>
                              <li>Use host/name <span className="font-mono text-zinc-200">{dnsHostName}</span>.</li>
                              <li>Paste the value below as the TXT record content.</li>
                              <li>Wait for DNS to propagate, then click <span className="text-zinc-200">Check verification</span>.</li>
                              <li>Leave the TXT record in place after verification succeeds.</li>
                            </ol>
                          </div>

                          {domain.verificationToken ? (
                            <div className="rounded-lg border border-white/[0.06] bg-black/20 p-3">
                              <p className="text-xs font-medium uppercase tracking-[0.18em] text-zinc-400">TXT Value</p>
                              <div className="mt-2 flex items-center gap-2 rounded-md border border-white/[0.06] bg-black/30 px-3 py-2">
                                <code className="min-w-0 flex-1 truncate text-xs text-zinc-200">{domain.verificationToken}</code>
                                <button
                                  onClick={() => handleCopy(domain.verificationToken!)}
                                  className="inline-flex items-center gap-1 text-xs text-zinc-400 transition-colors hover:text-zinc-200"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                  Copy
                                </button>
                              </div>
                              <p className="mt-2 text-[11px] leading-5 text-zinc-500">
                                For apex/root domains, use <span className="font-mono text-zinc-300">@</span> or leave the host/name blank if your DNS provider does not accept <span className="font-mono text-zinc-300">@</span>. Do not enter <span className="font-mono text-zinc-300">{domain.domain}</span> as the host.
                              </p>
                            </div>
                          ) : (
                            <div className="rounded-lg border border-white/[0.06] bg-black/20 p-3 text-[11px] leading-5 text-zinc-500">
                              The TXT verification value is not available yet. Reconnect for verification access or reload property health, then use the token shown here.
                            </div>
                          )}
                        </div>

                        <div className="space-y-3">
                          <ProviderStep
                            provider="Vercel"
                            href="https://vercel.com/dashboard/domains"
                            detail={`Open Vercel Dashboard → Domains → ${domain.domain} → DNS Records. Add a TXT record with host/name ${dnsHostName} and the value shown on this page.`}
                          />
                          <ProviderStep
                            provider="Cloudflare"
                            href="https://dash.cloudflare.com/"
                            detail={`Open your site in Cloudflare → DNS → Records. Add a TXT record with name ${dnsHostName} and paste the value shown on this page.`}
                          />
                          <ProviderStep
                            provider="GoDaddy"
                            href="https://dcc.godaddy.com/manage"
                            detail={`Open DNS for ${domain.domain} in GoDaddy. Add a new TXT record, use ${dnsHostName} as the host, and paste the value shown here.`}
                          />
                          <ProviderStep
                            provider="Namecheap"
                            href="https://ap.www.namecheap.com/Domains/DomainControlPanel"
                            detail={`Open Advanced DNS for ${domain.domain} in Namecheap. Add a TXT record, set host to @, and paste the value from this page. Do not use ${domain.domain} as the host.`}
                          />
                          <div className="rounded-lg border border-white/[0.06] bg-black/20 p-3 text-[11px] leading-5 text-zinc-500">
                            This app does not have DNS-provider write access yet, so it cannot create the TXT record for you automatically.
                          </div>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            ))}
          </PageCardBody>
        </PageCard>
      )}

    </DashboardPage>
  );
}
