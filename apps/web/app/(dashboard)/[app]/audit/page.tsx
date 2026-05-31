import type { Metadata } from 'next';
import { ActivitySquare, Lightbulb, Sparkles, TrendingUp } from 'lucide-react';
import { DashboardPage } from '@/components/dashboard-page';
import { AuditRecheckButton } from '@/components/audit-recheck-button';
import { AuditConnectGithub } from '@/components/audit-connect-github';
import { ALL_APPS_ID, APPS } from '@/lib/dashboard/apps';
import type { AppConfig } from '@/lib/dashboard/apps';
import { parseAllAppParam, parseTimeframeParam, timeframeToRange } from '@/lib/dashboard/params';
import {
  buildTrackingSuggestions,
  getEventAuditData,
  type CodeEvidence,
  type EventAuditData,
  type SuggestionImpact,
  type SuggestionCategory,
  type TrackingSuggestion,
} from '@/lib/dashboard/event-audit';
import { getCurrentUser } from '@/lib/auth/current-user';
import { getOrScanIntegration } from '@/lib/integrations/github';

export const metadata: Metadata = { title: 'Tracking Audit — SignalSplash' };

interface PageProps {
  params: Promise<{ app: string }>;
  searchParams: Promise<{ tf?: string; env?: string; picker?: string }>;
}

const IMPACT_STYLES: Record<SuggestionImpact, string> = {
  high: 'border-rose-400/25 bg-rose-400/5',
  medium: 'border-amber-400/25 bg-amber-400/5',
  low: 'border-sky-400/25 bg-sky-400/5',
};

const IMPACT_BADGE: Record<SuggestionImpact, string> = {
  high: 'bg-rose-400/15 text-rose-300 border-rose-400/30',
  medium: 'bg-amber-400/15 text-amber-300 border-amber-400/30',
  low: 'bg-sky-400/15 text-sky-300 border-sky-400/30',
};

const CATEGORY_LABEL: Record<SuggestionCategory, string> = {
  foundation: 'Foundation',
  conversion: 'Conversion',
  engagement: 'Engagement',
  attribution: 'Attribution',
  identification: 'Identification',
  product: 'Product',
};

const PROJECT_DOT: Record<string, string> = {
  cyan: 'bg-cyan-400',
  emerald: 'bg-emerald-400',
  violet: 'bg-violet-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
  blue: 'bg-blue-400',
  pink: 'bg-pink-400',
  zinc: 'bg-zinc-400',
  teal: 'bg-teal-400',
};

interface AggregatedSuggestion extends TrackingSuggestion {
  affectedApps: AppConfig[];
}

export default async function AuditPage({ params, searchParams }: PageProps) {
  const [routeParams, sp] = await Promise.all([params, searchParams]);
  const app = parseAllAppParam(routeParams.app);
  const timeframe = parseTimeframeParam(sp.tf, '7d');
  const { from, to } = timeframeToRange(timeframe);
  const pickerOpen = sp.picker === '1';

  const isAll = app.id === ALL_APPS_ID;
  const user = await getCurrentUser();

  // Resolve GitHub integrations for each in-scope app.
  const integrationsByApp = new Map<
    string,
    { hasToken: boolean; selectedRepo: { owner: string; name: string } | null; code: CodeEvidence | null }
  >();
  if (user) {
    const targetApps = isAll ? APPS : [app];
    await Promise.all(
      targetApps.map(async (a) => {
        const integration = await getOrScanIntegration(user.id, a.id);
        if (!integration) {
          integrationsByApp.set(a.id, { hasToken: false, selectedRepo: null, code: null });
          return;
        }
        const repo =
          integration.repoOwner && integration.repoName
            ? { owner: integration.repoOwner, name: integration.repoName }
            : null;
        const code: CodeEvidence | null = repo
          ? {
              trackEvents: Array.isArray(integration.detectedTrackEvents)
                ? (integration.detectedTrackEvents as string[])
                : [],
              hasIdentify: integration.detectedHasIdentify,
            }
          : null;
        integrationsByApp.set(a.id, { hasToken: true, selectedRepo: repo, code });
      }),
    );
  }

  // Per-app data so suggestions can be attributed back to specific projects.
  const perApp: Array<{ app: AppConfig; data: EventAuditData; suggestions: TrackingSuggestion[] }> = isAll
    ? await Promise.all(
        APPS.map(async (a) => {
          const data = await getEventAuditData(a.id, from, to);
          const code = integrationsByApp.get(a.id)?.code ?? undefined;
          // Apps without a connected repo contribute zero suggestions; they show a
          // per-project Connect prompt instead.
          const suggestions = code ? buildTrackingSuggestions(data, code) : [];
          return { app: a, data, suggestions };
        }),
      )
    : await (async () => {
        const data = await getEventAuditData(app.id, from, to);
        const code = integrationsByApp.get(app.id)?.code ?? undefined;
        const suggestions = code ? buildTrackingSuggestions(data, code) : [];
        return [{ app, data, suggestions }];
      })();

  // Aggregate stats and merge suggestions by id, collecting which apps trigger each.
  const totalEvents = perApp.reduce((s, p) => s + p.data.totalEvents, 0);
  const totalTrackEvents = perApp.reduce((s, p) => s + p.data.totalTrackEvents, 0);
  const totalSessions = perApp.reduce((s, p) => s + p.data.totalSessions, 0);
  const trackedPages = perApp.reduce((s, p) => s + p.data.topPages.filter((pg) => pg.trackEvents > 0).length, 0);
  const totalPagesTracked = perApp.reduce((s, p) => s + p.data.topPages.length, 0);
  const allEventNames = Array.from(
    new Set(perApp.flatMap((p) => p.data.uniqueEventNames)),
  ).sort();

  const conversionRate = totalSessions > 0
    ? Math.round((totalTrackEvents / totalSessions) * 10) / 10
    : 0;

  const aggregated = new Map<string, AggregatedSuggestion>();
  for (const { app: a, suggestions } of perApp) {
    for (const s of suggestions) {
      const existing = aggregated.get(s.id);
      if (existing) {
        if (!existing.affectedApps.find((x) => x.id === a.id)) existing.affectedApps.push(a);
      } else {
        aggregated.set(s.id, { ...s, affectedApps: [a] });
      }
    }
  }

  const suggestions = Array.from(aggregated.values()).sort((a, b) => {
    const order = { high: 0, medium: 1, low: 2 };
    return order[a.impact] - order[b.impact];
  });

  return (
    <DashboardPage
      title="Tracking Audit"
      description={`Suggestions to get more value from your analytics · ${app.name}`}
    >
      <div className="grid max-w-[52rem] gap-3 pl-1 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Events received" value={totalEvents} icon={ActivitySquare} tone="cyan" />
        <Stat label="Custom events" value={totalTrackEvents} icon={Sparkles} tone="violet" />
        <Stat
          label="Events / session"
          value={conversionRate}
          icon={TrendingUp}
          tone={conversionRate >= 1 ? 'emerald' : 'amber'}
          format="decimal"
        />
        <Stat
          label="Pages instrumented"
          value={trackedPages}
          suffix={totalPagesTracked > 0 ? ` / ${totalPagesTracked}` : ''}
          icon={Lightbulb}
          tone={trackedPages === totalPagesTracked && trackedPages > 0 ? 'emerald' : 'amber'}
        />
      </div>

      {!isAll && (
        <div className="mt-6">
          <AuditConnectGithub
            appId={app.id}
            appName={app.name}
            hasToken={integrationsByApp.get(app.id)?.hasToken ?? false}
            selectedRepo={integrationsByApp.get(app.id)?.selectedRepo ?? null}
            pickerInitiallyOpen={pickerOpen}
          />
        </div>
      )}

      {isAll && (
        <div className="mt-6 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {APPS.map((a) => {
            const i = integrationsByApp.get(a.id);
            if (i?.selectedRepo) return null;
            return (
              <AuditConnectGithub
                key={a.id}
                appId={a.id}
                appName={a.name}
                hasToken={i?.hasToken ?? false}
                selectedRepo={null}
                pickerInitiallyOpen={false}
              />
            );
          })}
        </div>
      )}

      <div className="mt-6">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold text-white">Opportunities</h2>
          <p className="text-xs text-zinc-500">
            {suggestions.length === 0 ? 'No issues found' : `${suggestions.length} suggestion${suggestions.length === 1 ? '' : 's'}`}
          </p>
        </div>

        {suggestions.length === 0 ? (
          <div className="rounded-xl border dashboard-card dashboard-card-amber dashboard-card-border-only px-6 py-10 text-center">
            <Sparkles className="mx-auto h-6 w-6 text-zinc-500" />
            <p className="mt-3 text-sm font-medium text-zinc-300">No suggestions to show</p>
            <p className="mt-1 text-xs text-zinc-500">
              Connect a GitHub repo above so we can reconcile suggestions against the calls already in your code.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {suggestions.map((s) => (
              <div key={s.id} className={`rounded-xl border ${IMPACT_STYLES[s.impact]} p-5`}>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-white">{s.title}</h3>
                      <span className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${IMPACT_BADGE[s.impact]}`}>
                        {s.impact}
                      </span>
                      <span className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                        {CATEGORY_LABEL[s.category]}
                      </span>
                      <div className="ml-auto">
                        <AuditRecheckButton />
                      </div>
                    </div>

                    {isAll && s.affectedApps.length > 0 && (
                      <div className="mt-3">
                        <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                          {s.affectedApps.length === APPS.length
                            ? 'Affects all projects'
                            : `Affects ${s.affectedApps.length} of ${APPS.length} project${s.affectedApps.length === 1 ? '' : 's'}`}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {s.affectedApps.map((a) => (
                            <span
                              key={a.id}
                              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] text-zinc-300"
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${PROJECT_DOT[a.color] ?? 'bg-zinc-400'}`} />
                              {a.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-3">
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Why it matters</p>
                      <p className="mt-1 text-sm text-zinc-300 leading-relaxed">{s.why}</p>
                    </div>

                    <div className="mt-3">
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">How to add it</p>
                      <p className="mt-1 text-sm text-zinc-400 leading-relaxed">{s.how}</p>
                    </div>

                    {s.example && (
                      <pre className="mt-3 overflow-x-auto rounded-lg border border-white/[0.06] bg-black/40 px-3 py-2.5 font-mono text-[11px] text-zinc-300 leading-relaxed">
                        {s.example}
                      </pre>
                    )}

                    {s.evidence && !isAll && (
                      <p className="mt-3 text-[11px] text-zinc-500">
                        <span className="font-semibold text-zinc-400">Detected:</span> {s.evidence}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {allEventNames.length > 0 && (
        <div className="mt-6 rounded-xl border dashboard-card dashboard-card-cyan dashboard-card-border-only p-5">
          <h3 className="text-sm font-semibold text-white">Currently tracked events</h3>
          <p className="mt-0.5 text-xs text-zinc-500">{allEventNames.length} unique event name{allEventNames.length === 1 ? '' : 's'}{isAll ? ' across all projects' : ''}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {allEventNames.map((name) => (
              <span key={name} className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                {name}
              </span>
            ))}
          </div>
        </div>
      )}
    </DashboardPage>
  );
}

const TONE_BG: Record<string, string> = {
  cyan: 'bg-cyan-400/10 text-cyan-300',
  emerald: 'bg-emerald-400/10 text-emerald-300',
  rose: 'bg-rose-400/10 text-rose-300',
  amber: 'bg-amber-400/10 text-amber-300',
  violet: 'bg-violet-400/10 text-violet-300',
};

const TONE_CARD: Record<keyof typeof TONE_BG, string> = {
  cyan: 'dashboard-card-cyan',
  emerald: 'dashboard-card-emerald',
  rose: 'dashboard-card-rose',
  amber: 'dashboard-card-amber',
  violet: 'dashboard-card-violet',
};

function Stat({
  label,
  value,
  suffix,
  icon: Icon,
  tone,
  format,
}: {
  label: string;
  value: number;
  suffix?: string;
  icon: typeof ActivitySquare;
  tone: keyof typeof TONE_BG;
  format?: 'int' | 'decimal';
}) {
  const display = format === 'decimal' ? value.toFixed(1) : value.toLocaleString();
  return (
    <div className={`rounded-xl border dashboard-card ${TONE_CARD[tone]} dashboard-card-border-only p-3`}>
      <div className="flex items-center gap-2.5">
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${TONE_BG[tone]}`}>
          <Icon className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/65">{label}</p>
          <p className="font-mono text-lg font-semibold text-white tabular-nums leading-tight">{display}{suffix}</p>
        </div>
      </div>
    </div>
  );
}
