import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { ArrowLeft, Check, CheckCircle2, ExternalLink } from 'lucide-react';
import { DashboardPage } from '@/components/dashboard-page';
import { SeoIssuesPanel } from '@/components/seo-issues-panel';
import { auth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { parseAllAppParam, parseTimeframeParam, timeframeToRange } from '@/lib/dashboard/params';
import { getSeoPages, type SeoPageRow } from '@/lib/analytics/storage';
import { auditSeoPageDetailed, ISSUE_DOT, ISSUE_STYLES, summarizeIssues, type SeoIssue } from '@/lib/dashboard/seo-audit';

export const metadata: Metadata = { title: 'SEO Report — SignalSplash' };

interface PageProps {
  params: Promise<{ app: string; slug?: string[] }>;
  searchParams: Promise<{ tf?: string; env?: string }>;
}

export default async function SeoDetailPage({ params, searchParams }: PageProps) {
  const [{ app: appSlug, slug }, sp] = await Promise.all([params, searchParams]);
  const path = slug && slug.length > 0 ? '/' + slug.map((s) => decodeURIComponent(s)).join('/') : '/';
  const app = parseAllAppParam(appSlug);
  const timeframe = parseTimeframeParam(sp.tf);
  const { from, to } = timeframeToRange(timeframe);

  const appId = app.id === '__all__' ? 'signalsplash' : app.id;
  const pages = await getSeoPages(appId, from, to, 500);
  const page = pages.find((p) => p.path === path);
  if (!page) notFound();

  const { issues } = auditSeoPageDetailed(page, pages);
  const summary = summarizeIssues(issues);

  const session = await auth.api.getSession({ headers: await headers() });
  const githubConnected = session
    ? Boolean(
        await prisma.githubIntegration.findUnique({
          where: { userId_appId: { userId: session.user.id, appId } },
          select: { repoOwner: true, repoName: true, defaultBranch: true },
        }).then((g) => g?.repoOwner && g.repoName && g.defaultBranch),
      )
    : false;

  const qs = new URLSearchParams();
  if (sp.tf) qs.set('tf', sp.tf);
  const backHref = `/${appSlug}/seo${qs.toString() ? `?${qs.toString()}` : ''}`;

  const titleLengthOk = !!(page.title && page.title.length >= 20 && page.title.length <= 70);
  const descLengthOk = !!(page.description && page.description.length >= 80 && page.description.length <= 160);
  const h1Ok = page.h1Count === 1;
  const canonicalHttps = !!(page.canonical && page.canonical.startsWith('https://'));
  const allImagesAlt = (page.imgCount ?? 0) > 0 && (page.imgMissingAlt ?? 0) === 0;
  const indexable = !page.robots || !/noindex/i.test(page.robots);
  const viewportOk = !!(page.viewport && /width=device-width/i.test(page.viewport));
  const charsetOk = !!(page.charset && /utf-?8/i.test(page.charset));
  const wordCountOk = (page.wordCount ?? 0) >= 300;
  const ogComplete = !!(page.ogTitle && page.ogImage && page.ogDescription);
  const twitterValid = !!page.twitterCard;

  return (
    <DashboardPage
      before={
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 transition-colors hover:text-zinc-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to SEO
        </Link>
      }
      title={
        <span className="block truncate">{page.title || '(no title)'}</span>
      }
      description={
        <span className="mt-1 inline-block rounded-md border border-white/[0.06] bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] text-zinc-400">
          {page.path}
        </span>
      }
      actions={
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {summary.errors > 0 && <Pill level="error" count={summary.errors} label="errors" />}
          {summary.warns > 0 && <Pill level="warn" count={summary.warns} label="warnings" />}
          {summary.infos > 0 && <Pill level="info" count={summary.infos} label="suggestions" />}
          {summary.total === 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1.5 text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> All clean
            </span>
          )}
        </div>
      }
    >
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <SeoIssuesPanel
            issues={issues}
            appId={appId}
            pagePath={page.path}
            githubConnected={githubConnected}
          />
          <MetaPanel
            page={page}
            titleLengthOk={titleLengthOk}
            descLengthOk={descLengthOk}
            h1Ok={h1Ok}
            canonicalHttps={canonicalHttps}
          />
          <SocialPanel page={page} ogComplete={ogComplete} twitterValid={twitterValid} />
          <StructuredPanel page={page} />
        </div>
        <div className="space-y-4">
          <StatsPanel page={page} allImagesAlt={allImagesAlt} wordCountOk={wordCountOk} />
          <CrawlPanel
            page={page}
            indexable={indexable}
            viewportOk={viewportOk}
            charsetOk={charsetOk}
          />
        </div>
      </div>
    </DashboardPage>
  );
}

function Pill({ level, count, label }: { level: SeoIssue['level']; count: number; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 ${ISSUE_STYLES[level]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${ISSUE_DOT[level]}`} />
      <span className="tabular-nums">{count}</span> {label}
    </span>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-zinc-500">{description}</p>}
      </div>
      {children}
    </div>
  );
}

function PassMark({ note }: { note?: string }) {
  return (
    <span className="ml-2 inline-flex items-center gap-1 align-middle text-[10px] font-medium uppercase tracking-wider text-emerald-400">
      <span className="flex h-3 w-3 items-center justify-center rounded-full bg-emerald-400/15">
        <Check className="h-2 w-2" />
      </span>
      {note ?? 'Good'}
    </span>
  );
}

function Field({
  label,
  value,
  mono,
  tone,
  pass,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  tone?: 'missing' | 'ok';
  pass?: string | boolean;
}) {
  const valueClass = tone === 'missing' ? 'text-zinc-600 italic' : tone === 'ok' ? 'text-emerald-300' : 'text-zinc-200';
  return (
    <div className="grid grid-cols-3 gap-3 border-b border-white/[0.04] py-2.5 last:border-b-0 last:pb-0 first:pt-0">
      <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
        {label}
      </dt>
      <dd className={`col-span-2 break-words text-xs ${mono ? 'font-mono' : ''} ${valueClass}`}>
        {value}
        {pass ? <PassMark note={typeof pass === 'string' ? pass : undefined} /> : null}
      </dd>
    </div>
  );
}

function pres(value: string | null | undefined) {
  if (value === null || value === undefined || value === '') return { value: '— missing —' as const, tone: 'missing' as const };
  return { value, tone: undefined };
}

function MetaPanel({
  page,
  titleLengthOk,
  descLengthOk,
  h1Ok,
  canonicalHttps,
}: {
  page: SeoPageRow;
  titleLengthOk: boolean;
  descLengthOk: boolean;
  h1Ok: boolean;
  canonicalHttps: boolean;
}) {
  const titleLen = page.title?.length ?? 0;
  const descLen = page.description?.length ?? 0;
  const c = pres(page.canonical);

  const titleValue = page.title ? (
    <span className="inline-flex flex-wrap items-baseline gap-2">
      <span>{page.title}</span>
      <span className="font-mono text-[10px] text-zinc-500">{titleLen} chars</span>
    </span>
  ) : (
    <span className="text-zinc-600 italic">— missing —</span>
  );

  const descValue = page.description ? (
    <span className="inline-flex flex-wrap items-baseline gap-2">
      <span>{page.description}</span>
      <span className="font-mono text-[10px] text-zinc-500">{descLen} chars</span>
    </span>
  ) : (
    <span className="text-zinc-600 italic">— missing —</span>
  );

  const h1Value = page.firstH1 ? (
    <span className="inline-flex flex-wrap items-baseline gap-2">
      <span>{page.firstH1}</span>
      <span className="font-mono text-[10px] text-zinc-500">{page.h1Count ?? 0} on page</span>
    </span>
  ) : (
    <span className="text-zinc-600 italic">— missing —</span>
  );

  return (
    <Section title="Meta & headings" description="Core fields rendered in search results">
      <dl>
        <Field
          label="Title"
          value={titleValue}
          pass={page.title && titleLengthOk ? 'good' : undefined}
        />
        <Field
          label="Description"
          value={descValue}
          pass={page.description && descLengthOk ? 'good' : undefined}
        />
        <Field
          label="Canonical"
          value={c.value}
          tone={c.tone}
          mono
          pass={canonicalHttps ? 'https' : undefined}
        />
        <Field
          label="First H1"
          value={h1Value}
          pass={page.firstH1 && h1Ok ? 'good' : undefined}
        />
      </dl>
    </Section>
  );
}

function SocialPanel({
  page,
  ogComplete,
  twitterValid,
}: {
  page: SeoPageRow;
  ogComplete: boolean;
  twitterValid: boolean;
}) {
  const hasOg = !!(page.ogTitle || page.ogDescription || page.ogImage);
  const hasTw = !!(page.twitterCard || page.twitterTitle || page.twitterImage);
  return (
    <Section title="Social previews" description="Open Graph and Twitter cards control link previews">
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Open Graph</p>
            {ogComplete ? <PassMark note="complete" /> : null}
          </div>
          {hasOg ? (
            <dl>
              <Field label="og:title" value={pres(page.ogTitle).value} tone={pres(page.ogTitle).tone} />
              <Field label="og:description" value={pres(page.ogDescription).value} tone={pres(page.ogDescription).tone} />
              <Field label="og:image" value={pres(page.ogImage).value} tone={pres(page.ogImage).tone} mono />
              <Field label="og:type" value={pres(page.ogType).value} tone={pres(page.ogType).tone} mono />
              <Field label="og:site_name" value={pres(page.ogSiteName).value} tone={pres(page.ogSiteName).tone} />
            </dl>
          ) : (
            <p className="text-xs text-zinc-600 italic">No Open Graph tags detected</p>
          )}
        </div>
        <div>
          <div className="mb-2 flex items-center gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Twitter / X</p>
            {twitterValid ? <PassMark /> : null}
          </div>
          {hasTw ? (
            <dl>
              <Field label="twitter:card" value={pres(page.twitterCard).value} tone={pres(page.twitterCard).tone} mono />
              <Field label="twitter:title" value={pres(page.twitterTitle).value} tone={pres(page.twitterTitle).tone} />
              <Field label="twitter:description" value={pres(page.twitterDescription).value} tone={pres(page.twitterDescription).tone} />
              <Field label="twitter:image" value={pres(page.twitterImage).value} tone={pres(page.twitterImage).tone} mono />
              <Field label="twitter:site" value={pres(page.twitterSite).value} tone={pres(page.twitterSite).tone} />
            </dl>
          ) : (
            <p className="text-xs text-zinc-600 italic">No Twitter card tags detected</p>
          )}
        </div>
      </div>
    </Section>
  );
}

function StructuredPanel({ page }: { page: SeoPageRow }) {
  const types = page.structuredDataTypes ?? [];
  return (
    <Section title="Structured data" description="JSON-LD enables rich results in Google search">
      {page.hasStructuredData && types.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {types.map((t) => (
            <span key={t} className="inline-flex items-center rounded-md border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
              {t}
            </span>
          ))}
          <PassMark note="present" />
        </div>
      ) : page.hasStructuredData ? (
        <div className="flex items-center gap-2">
          <p className="text-xs text-zinc-400">JSON-LD detected</p>
          <PassMark note="present" />
        </div>
      ) : (
        <p className="text-xs text-zinc-600 italic">No JSON-LD blocks detected on this page</p>
      )}
    </Section>
  );
}

function StatsPanel({
  page,
  allImagesAlt,
  wordCountOk,
}: {
  page: SeoPageRow;
  allImagesAlt: boolean;
  wordCountOk: boolean;
}) {
  return (
    <Section title="Page stats">
      <dl>
        <Field label="Views" value={page.views.toLocaleString()} mono />
        <Field
          label="Word count"
          value={(page.wordCount ?? 0).toLocaleString()}
          mono
          pass={wordCountOk ? 'enough depth' : undefined}
        />
        <Field label="Internal links" value={String(page.internalLinks ?? 0)} mono />
        <Field label="External links" value={String(page.externalLinks ?? 0)} mono />
        <Field label="Images" value={String(page.imgCount ?? 0)} mono />
        <Field
          label="Missing alt"
          value={String(page.imgMissingAlt ?? 0)}
          mono
          tone={(page.imgMissingAlt ?? 0) > 0 ? undefined : 'ok'}
          pass={allImagesAlt ? 'all described' : undefined}
        />
      </dl>
    </Section>
  );
}

function CrawlPanel({
  page,
  indexable,
  viewportOk,
  charsetOk,
}: {
  page: SeoPageRow;
  indexable: boolean;
  viewportOk: boolean;
  charsetOk: boolean;
}) {
  return (
    <Section title="Crawl & technical">
      <dl>
        <Field
          label="Robots"
          value={pres(page.robots).value}
          tone={pres(page.robots).tone}
          mono
          pass={indexable ? 'indexable' : undefined}
        />
        <Field
          label="Lang"
          value={pres(page.lang).value}
          tone={pres(page.lang).tone}
          mono
          pass={page.lang ? 'set' : undefined}
        />
        <Field
          label="Charset"
          value={pres(page.charset).value}
          tone={pres(page.charset).tone}
          mono
          pass={charsetOk ? 'utf-8' : undefined}
        />
        <Field
          label="Viewport"
          value={pres(page.viewport).value}
          tone={pres(page.viewport).tone}
          mono
          pass={viewportOk ? 'mobile-ready' : undefined}
        />
        <Field label="Theme color" value={pres(page.themeColor).value} tone={pres(page.themeColor).tone} mono />
      </dl>
      {page.canonical && (
        <a
          href={page.canonical}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300"
        >
          Open canonical <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </Section>
  );
}
