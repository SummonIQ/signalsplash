import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/admin/guard';
import { pool } from '@/lib/db/pool';
import { prisma } from '@/lib/db/prisma';
import {
  Activity,
  CheckCircle2,
  Circle,
  ExternalLink,
  Key,
  Search,
  Users,
  Zap,
  Database,
  Globe,
} from 'lucide-react';
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableContainer,
  DataTableHead,
  DataTableHeaderCell,
  DataTableHeaderRow,
  DataTableMessageCell,
  DataTableRow,
} from '@/components/data-table';

export const metadata: Metadata = { title: 'Admin — SignalSplash' };

async function getAdminStats() {
  const [totals, appBreakdown, signalsplashUsers, gscToken] = await Promise.all([
    pool.query(`
      SELECT
        (SELECT COUNT(*) FROM analytics_events)::int  AS events,
        (SELECT COUNT(*) FROM analytics_sessions)::int AS sessions,
        (SELECT COUNT(*) FROM analytics_users)::int    AS "analyticsUsers"
    `),
    pool.query(`
      SELECT
        "appId",
        COUNT(DISTINCT "sessionId")::int  AS sessions,
        COUNT(*)::int                     AS events,
        MAX(timestamp)                    AS "lastEvent"
      FROM analytics_events
      GROUP BY "appId"
      ORDER BY events DESC
    `),
    prisma.user.findMany({
      select: { id: true, email: true, name: true, createdAt: true, emailVerified: true },
      orderBy: { createdAt: 'desc' },
    }),
    pool.query(`SELECT EXISTS(SELECT 1 FROM google_search_console_token LIMIT 1) AS connected`),
  ]);

  return {
    totals: totals.rows[0] as { events: number; sessions: number; analyticsUsers: number },
    apps: appBreakdown.rows as { appId: string; sessions: number; events: number; lastEvent: number }[],
    users: signalsplashUsers,
    gscConnected: gscToken.rows[0]?.connected === true,
  };
}

function timeAgo(ts: Date | number) {
  const diff = Date.now() - new Date(ts).getTime();
  if (diff < 60_000) return `${Math.round(diff / 1000)}s ago`;
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.round(diff / 3_600_000)}h ago`;
  return `${Math.round(diff / 86_400_000)}d ago`;
}

function StatCard({ label, value, icon: Icon }: { label: string; value: number | string; icon: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="h-4 w-4 text-zinc-500" />
        <span className="text-xs text-zinc-500">{label}</span>
      </div>
      <p className="text-2xl font-bold tabular-nums text-white">{value.toLocaleString()}</p>
    </div>
  );
}

export default async function AdminPage() {
  await requireAdmin();
  const { totals, apps, users, gscConnected } = await getAdminStats();

  const setupTasks = [
    {
      id: 'gsc-oauth',
      title: 'Create Google OAuth app for Search Console',
      status: gscConnected ? 'done' : 'pending',
      description: 'You need a Google Cloud OAuth 2.0 client to authorize access to Search Console data via the API.',
      steps: [
        'Go to console.cloud.google.com and create a new project (e.g. "SignalSplash")',
        'In APIs & Services → Library, search for "Google Search Console API" and click Enable',
        'Go to APIs & Services → OAuth consent screen → External → fill in app name "SignalSplash", your email as support/developer contact, then Save',
        'Go to APIs & Services → Credentials → Create Credentials → OAuth client ID',
        'Application type: Web application. Name: SignalSplash',
        'Authorized redirect URI: https://signalsplash.com/api/search-console/callback',
        'Click Create — copy the Client ID and Client Secret',
        'Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to Vercel environment variables',
        'Redeploy signalsplash so the new env vars take effect',
      ],
      links: [
        { label: 'Google Cloud Console', href: 'https://console.cloud.google.com' },
        { label: 'Vercel Env Vars', href: 'https://vercel.com/summon-iq/applab-analytics-api/settings/environment-variables' },
      ],
    },
    {
      id: 'gsc-verify',
      title: 'Verify Search Console property ownership',
      status: gscConnected ? 'done' : 'pending',
      description: 'Your sites must be verified in Google Search Console before the API can return data for them.',
      steps: [
        'Go to search.google.com/search-console and sign in with your Google account',
        'Click "Add property" → URL prefix → enter https://grabbatime.com (repeat for each site)',
        'Verify ownership: HTML file method (download file, upload to /public/ in the project, deploy) OR DNS TXT record via your domain registrar',
        'Once verified, confirm the property shows data in the Search Console UI before connecting here',
        'Add yourself as owner if using a secondary Google account',
      ],
      links: [
        { label: 'Google Search Console', href: 'https://search.google.com/search-console' },
      ],
    },
    {
      id: 'gsc-connect',
      title: 'Connect Search Console to SignalSplash',
      status: gscConnected ? 'done' : 'pending',
      description: 'Once OAuth is configured and your sites are verified, connect your account to start pulling query data.',
      steps: [
        'Ensure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set in Vercel env vars',
        'Redeploy signalsplash if env vars were just added',
        'Go to /searches and click "Connect Google Search Console"',
        'Authorize the OAuth flow with the Google account that owns your Search Console properties',
        'Once connected, Search Console data (impressions, clicks, queries, CTR) will appear on the Search tab for each site',
        'Data takes up to 48h to refresh — the API returns data up to 3 days delayed',
      ],
      links: [
        { label: 'Search Dashboard', href: '/searches' },
      ],
    },
    {
      id: 'ipinfo-token',
      title: 'Add ipinfo.io token for richer location data',
      status: 'pending',
      description: 'Free tier (50k req/month) works without a token but rate-limits aggressively. A free account token removes limits and adds reverse geocoding.',
      steps: [
        'Sign up at ipinfo.io (free tier = 50k lookups/month)',
        'Go to ipinfo.io/account/token and copy your access token',
        'Add IPINFO_TOKEN to Vercel environment variables for signalsplash',
        'Redeploy — new sessions will now include postal code, ISP, and timezone in location data',
        'Existing sessions without location data will NOT be backfilled (only new sessions enriched)',
      ],
      links: [
        { label: 'ipinfo.io signup', href: 'https://ipinfo.io/signup' },
        { label: 'Vercel Env Vars', href: 'https://vercel.com/summon-iq/applab-analytics-api/settings/environment-variables' },
      ],
    },
  ];

  const doneTasks = setupTasks.filter((t) => t.status === 'done').length;

  return (
    <div className="min-h-screen bg-[#09090b] px-6 py-12">
      <div className="mx-auto max-w-4xl space-y-10">

        {/* Header */}
        <div>
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400/10 ring-1 ring-cyan-400/20">
              <Zap className="h-4 w-4 text-cyan-400" />
            </div>
            <span className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Admin</span>
          </div>
          <h1 className="text-2xl font-bold text-white">SignalSplash Admin</h1>
        </div>

        {/* Stats */}
        <section>
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-zinc-500">Platform Overview</h2>
          <div className="grid grid-cols-3 gap-4">
            <StatCard label="Total Events" value={totals.events} icon={Activity} />
            <StatCard label="Total Sessions" value={totals.sessions} icon={Globe} />
            <StatCard label="Analytics Users" value={totals.analyticsUsers} icon={Users} />
          </div>
        </section>

        {/* App breakdown */}
        <section>
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-zinc-500">Apps Ingesting Data</h2>
          <DataTableContainer>
            <DataTable>
              <DataTableHead>
                <DataTableHeaderRow>
                  {['App ID', 'Events', 'Sessions', 'Last Event'].map((h) => (
                    <DataTableHeaderCell key={h}>{h}</DataTableHeaderCell>
                  ))}
                </DataTableHeaderRow>
              </DataTableHead>
              <DataTableBody>
                {apps.map((app) => (
                  <DataTableRow key={app.appId}>
                    <DataTableCell>
                      <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-xs text-cyan-400">{app.appId}</span>
                    </DataTableCell>
                    <DataTableCell className="tabular-nums text-zinc-300">{app.events.toLocaleString()}</DataTableCell>
                    <DataTableCell className="tabular-nums text-zinc-400">{app.sessions.toLocaleString()}</DataTableCell>
                    <DataTableCell className="text-zinc-500 text-xs">{app.lastEvent ? timeAgo(app.lastEvent) : '—'}</DataTableCell>
                  </DataTableRow>
                ))}
              </DataTableBody>
            </DataTable>
          </DataTableContainer>
        </section>

        {/* SignalSplash users */}
        <section>
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-zinc-500">
            SignalSplash Accounts ({users.length})
          </h2>
          <DataTableContainer>
            <DataTable>
              <DataTableHead>
                <DataTableHeaderRow>
                  {['Name', 'Email', 'Verified', 'Joined'].map((h) => (
                    <DataTableHeaderCell key={h}>{h}</DataTableHeaderCell>
                  ))}
                </DataTableHeaderRow>
              </DataTableHead>
              <DataTableBody>
                {users.length === 0 ? (
                  <tr><DataTableMessageCell colSpan={4}>No accounts yet</DataTableMessageCell></tr>
                ) : users.map((u) => (
                  <DataTableRow key={u.id}>
                    <DataTableCell className="text-zinc-300">{u.name || '—'}</DataTableCell>
                    <DataTableCell className="text-zinc-400 font-mono text-xs">{u.email}</DataTableCell>
                    <DataTableCell>
                      {u.emailVerified
                        ? <span className="text-emerald-400 text-xs">✓ verified</span>
                        : <span className="text-amber-400 text-xs">pending</span>}
                    </DataTableCell>
                    <DataTableCell className="text-zinc-500 text-xs">{timeAgo(u.createdAt)}</DataTableCell>
                  </DataTableRow>
                ))}
              </DataTableBody>
            </DataTable>
          </DataTableContainer>
        </section>

        {/* Setup tasks */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Setup Tasks</h2>
            <span className="text-xs text-zinc-600">{doneTasks}/{setupTasks.length} complete</span>
          </div>
          <div className="space-y-3">
            {setupTasks.map((task) => {
              const done = task.status === 'done';
              return (
                <div key={task.id} className={`rounded-xl border p-5 ${done ? 'border-emerald-500/20 bg-emerald-950/10' : 'border-white/[0.06] bg-white/[0.02]'}`}>
                  <div className="mb-3 flex items-center gap-3">
                    <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${done ? 'bg-emerald-400/10' : 'bg-white/[0.04]'}`}>
                      <Search className={`h-3.5 w-3.5 ${done ? 'text-emerald-400' : 'text-zinc-400'}`} />
                    </div>
                    <span className="text-sm font-semibold text-white">{task.title}</span>
                    {done ? (
                      <span className="ml-auto flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-950/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" /> Done
                      </span>
                    ) : (
                      <span className="ml-auto flex items-center gap-1 rounded-full border border-amber-500/20 bg-amber-950/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-amber-400">
                        <Circle className="h-3 w-3" /> Pending
                      </span>
                    )}
                  </div>
                  {'description' in task && task.description && (
                    <p className="ml-10 mb-3 text-xs text-zinc-500 leading-relaxed">{task.description}</p>
                  )}
                  {task.steps.length > 0 && (
                    <ol className="ml-10 space-y-1.5 border-t border-white/[0.04] pt-3">
                      {task.steps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-zinc-500">
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/[0.04] text-[10px] font-semibold text-zinc-600">{i + 1}</span>
                          <span className="leading-relaxed">{step}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                  {task.links.length > 0 && (
                    <div className="ml-10 mt-3 flex flex-wrap gap-2">
                      {task.links.map((link) => (
                        <a key={link.href} href={link.href} target={link.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer"
                           className="flex items-center gap-1 rounded-lg border border-white/[0.08] px-3 py-1 text-xs text-zinc-400 transition-colors hover:border-cyan-400/20 hover:text-cyan-400">
                          {link.label}
                          {link.href.startsWith('http') && <ExternalLink className="h-3 w-3" />}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* SDK info */}
        <section>
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-zinc-500">SDK</h2>
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/10 p-5 flex items-center gap-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-400/10">
              <Database className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white"><code className="font-mono">@summoniq/signalsplash-client-sdk@1.1.1</code> deployed on all projects</p>
              <p className="text-xs text-zinc-500 mt-0.5">grabbatime · budgetbloom · gimmejob — web vitals fix + user identity tracking</p>
            </div>
            <span className="ml-auto flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-950/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-emerald-400">
              <CheckCircle2 className="h-3 w-3" /> Done
            </span>
          </div>
        </section>

      </div>
    </div>
  );
}
