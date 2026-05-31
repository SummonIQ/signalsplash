import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, ChevronRight, FileText, Image as ImageIcon, Link as LinkIcon } from 'lucide-react';
import { DashboardPage } from '@/components/dashboard-page';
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
import { parseAllAppParam, parseTimeframeParam, timeframeToRange } from '@/lib/dashboard/params';
import { getSeoPages } from '@/lib/analytics/storage';
import { auditSeoPage } from '@/lib/dashboard/seo-audit';

export const metadata: Metadata = { title: 'SEO — SignalSplash' };

interface PageProps {
  params: Promise<{ app: string }>;
  searchParams: Promise<{ tf?: string; env?: string }>;
}

export default async function SeoPage({ params, searchParams }: PageProps) {
  const [routeParams, sp] = await Promise.all([params, searchParams]);
  const app = parseAllAppParam(routeParams.app);
  const timeframe = parseTimeframeParam(sp.tf);
  const { from, to } = timeframeToRange(timeframe);

  const appId = app.id === '__all__' ? 'signalsplash' : app.id;
  const pages = await getSeoPages(appId, from, to, 100);

  const audited = pages.map((p) => ({ page: p, issues: auditSeoPage(p, pages) }));
  const totalPages = audited.length;
  const totalErrors = audited.reduce((s, a) => s + a.issues.filter((i) => i.level === 'error').length, 0);
  const totalWarns = audited.reduce((s, a) => s + a.issues.filter((i) => i.level === 'warn').length, 0);
  const cleanPages = audited.filter((a) => a.issues.length === 0).length;

  const qs = new URLSearchParams();
  if (sp.tf) qs.set('tf', sp.tf);
  const querySuffix = qs.toString() ? `?${qs.toString()}` : '';

  return (
    <DashboardPage title="SEO" description={`On-page SEO audit · ${app.name}`}>
      <div className="grid max-w-[52rem] gap-3 pl-1 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label="Pages tracked" value={totalPages} icon={FileText} tone="cyan" />
        <SummaryCard label="Clean pages" value={cleanPages} icon={CheckCircle2} tone="emerald" />
        <SummaryCard label="Errors" value={totalErrors} icon={AlertCircle} tone="rose" />
        <SummaryCard label="Warnings" value={totalWarns} icon={AlertCircle} tone="amber" />
      </div>

      <DataTableContainer className="mt-6">
        <DataTable>
          <DataTableHead>
            <DataTableHeaderRow>
              <DataTableHeaderCell>Page</DataTableHeaderCell>
              <DataTableHeaderCell>Path</DataTableHeaderCell>
              <DataTableHeaderCell>Issues</DataTableHeaderCell>
              <DataTableHeaderCell>Words</DataTableHeaderCell>
              <DataTableHeaderCell>Links</DataTableHeaderCell>
              <DataTableHeaderCell>Images</DataTableHeaderCell>
              <DataTableHeaderCell>Views</DataTableHeaderCell>
              <DataTableHeaderCell className="w-8" aria-label="Actions" />
            </DataTableHeaderRow>
          </DataTableHead>
          <DataTableBody>
            {audited.length === 0 ? (
              <tr>
                <DataTableMessageCell colSpan={8}>
                  No SEO data yet — make sure your SDK is up to date.
                </DataTableMessageCell>
              </tr>
            ) : audited.map(({ page: p, issues }) => {
              const errors = issues.filter((i) => i.level === 'error').length;
              const warns = issues.filter((i) => i.level === 'warn').length;
              const infos = issues.filter((i) => i.level === 'info').length;
              const slug = p.path === '/' ? '' : p.path.replace(/^\//, '');
              const detailHref = `/${routeParams.app}/seo/p${slug ? `/${slug}` : ''}${querySuffix}`;
              return (
                <DataTableRow key={p.path} className="group cursor-pointer hover:bg-white/[0.03]">
                  <DataTableCell className="max-w-[360px]">
                    <Link href={detailHref} className="block">
                      <div className="truncate text-zinc-200" title={p.title ?? undefined}>{p.title || <span className="text-zinc-600">(no title)</span>}</div>
                      {p.description ? (
                        <div className="mt-1 line-clamp-2 text-xs text-zinc-500">{p.description}</div>
                      ) : null}
                    </Link>
                  </DataTableCell>
                  <DataTableCell className="max-w-[220px]">
                    <Link href={detailHref} className="block">
                      <div className="truncate font-mono text-xs text-zinc-400" title={p.path}>{p.path}</div>
                    </Link>
                  </DataTableCell>
                  <DataTableCell>
                    <Link href={detailHref} className="block">
                      {issues.length === 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" />Clean</span>
                      ) : (
                        <div className="flex items-center gap-1.5 text-xs">
                          {errors > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/20 bg-rose-400/10 px-1.5 py-0.5 text-rose-300 tabular-nums">
                              <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />{errors}
                            </span>
                          )}
                          {warns > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/20 bg-amber-400/10 px-1.5 py-0.5 text-amber-300 tabular-nums">
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />{warns}
                            </span>
                          )}
                          {infos > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-sky-400/20 bg-sky-400/10 px-1.5 py-0.5 text-sky-300 tabular-nums">
                              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />{infos}
                            </span>
                          )}
                        </div>
                      )}
                    </Link>
                  </DataTableCell>
                  <DataTableCell className="font-mono text-xs text-zinc-400 tabular-nums">
                    <Link href={detailHref} className="block">{p.wordCount ?? '—'}</Link>
                  </DataTableCell>
                  <DataTableCell className="text-xs text-zinc-400">
                    <Link href={detailHref} className="inline-flex items-center gap-1"><LinkIcon className="h-3 w-3 text-zinc-600" />{(p.internalLinks ?? 0)}/{(p.externalLinks ?? 0)}</Link>
                  </DataTableCell>
                  <DataTableCell className="text-xs text-zinc-400">
                    <Link href={detailHref} className="inline-flex items-center gap-1">
                      <ImageIcon className="h-3 w-3 text-zinc-600" />
                      {p.imgCount ?? 0}
                      {(p.imgMissingAlt ?? 0) > 0 ? <span className="text-rose-400"> · {p.imgMissingAlt} no alt</span> : null}
                    </Link>
                  </DataTableCell>
                  <DataTableCell className="font-mono text-xs text-zinc-400 tabular-nums">
                    <Link href={detailHref} className="block">{p.views.toLocaleString()}</Link>
                  </DataTableCell>
                  <DataTableCell className="text-zinc-600 group-hover:text-zinc-300">
                    <Link href={detailHref} aria-label="View report"><ChevronRight className="h-4 w-4" /></Link>
                  </DataTableCell>
                </DataTableRow>
              );
            })}
          </DataTableBody>
        </DataTable>
      </DataTableContainer>
    </DashboardPage>
  );
}

const TONE_BG: Record<string, string> = {
  cyan: 'bg-cyan-400/10 text-cyan-300',
  emerald: 'bg-emerald-400/10 text-emerald-300',
  rose: 'bg-rose-400/10 text-rose-300',
  amber: 'bg-amber-400/10 text-amber-300',
};

const TONE_CARD: Record<keyof typeof TONE_BG, string> = {
  cyan: 'dashboard-card-cyan',
  emerald: 'dashboard-card-emerald',
  rose: 'dashboard-card-rose',
  amber: 'dashboard-card-amber',
};

function SummaryCard({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof FileText; tone: keyof typeof TONE_BG }) {
  return (
    <div className={`rounded-xl border dashboard-card ${TONE_CARD[tone]} dashboard-card-border-only p-3`}>
      <div className="flex items-center gap-2.5">
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${TONE_BG[tone]}`}>
          <Icon className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/65">{label}</p>
          <p className="font-mono text-lg font-semibold text-white tabular-nums leading-tight">{value.toLocaleString()}</p>
        </div>
      </div>
    </div>
  );
}
