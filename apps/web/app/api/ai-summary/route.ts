import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/server';
import { getSummary } from '@/lib/analytics/storage';
import { APPS } from '@/lib/dashboard/apps';

export const runtime = 'nodejs';

const MODEL = 'gpt-4o-mini';
const SYSTEM_PROMPT = `You are an analytics co-pilot. In ONE short paragraph (40–70 words), summarize what's notable about a website's traffic vs the previous period. Be concrete: name actual page paths, referrers, devices, or countries when their share is unusual. Mention the largest mover (positive or negative). Use percentages when comparing. No fluff, no greetings, no markdown.`;

interface CompactSummary {
  pageViews: number;
  uniqueVisitors: number;
  sessions: number;
  avgDurationSec: number;
  bounceRate: number;
  topPages: Array<{ path: string; views: number }>;
  topReferrers: Array<{ referrer: string; visits: number }>;
  devices: Record<string, number>;
  countries: Array<{ country: string; count: number }>;
}

function compact(summary: Awaited<ReturnType<typeof getSummary>>): CompactSummary {
  return {
    pageViews: summary.totalPageViews,
    uniqueVisitors: summary.uniqueVisitors,
    sessions: summary.totalSessions,
    avgDurationSec: summary.averageSessionDuration,
    bounceRate: Number((summary.bounceRate * 100).toFixed(1)),
    topPages: summary.topPages.slice(0, 5).map((p: { path: string | null; views: number }) => ({ path: p.path ?? '/', views: p.views })),
    topReferrers: (summary.topReferrers ?? []).slice(0, 5).map((r: { referrer: string | null; visits: number }) => ({ referrer: r.referrer ?? 'direct', visits: r.visits })),
    devices: summary.deviceBreakdown,
    countries: (summary.topCountries ?? []).slice(0, 5).map((c: { country: string | null; count: number }) => ({ country: c.country ?? '—', count: c.count })),
  };
}

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'OPENAI_API_KEY missing' }, { status: 500 });

  const { searchParams } = new URL(req.url);
  const appId = searchParams.get('appId') ?? '__all__';
  const tf = searchParams.get('tf') ?? '7d';

  const days = tf === '1d' ? 1 : tf === '30d' ? 30 : tf === '90d' ? 90 : 7;
  const now = Date.now();
  const ms = days * 24 * 60 * 60 * 1000;
  const currentFrom = now - ms;
  const previousFrom = now - 2 * ms;
  const previousTo = currentFrom;

  const visibleAppIds = APPS.map((a) => a.id);
  const appIds = appId === '__all__' ? visibleAppIds : [appId];

  const [currentList, previousList] = await Promise.all([
    Promise.all(appIds.map((id) => getSummary(id, currentFrom, now))),
    Promise.all(appIds.map((id) => getSummary(id, previousFrom, previousTo))),
  ]);

  type SummaryShape = Awaited<ReturnType<typeof getSummary>>;
  const merged = (parts: SummaryShape[]): SummaryShape => {
    const base = parts[0];
    if (parts.length === 1) return base;
    return parts.slice(1).reduce<SummaryShape>((acc, s) => ({
      ...acc,
      totalPageViews: acc.totalPageViews + s.totalPageViews,
      uniqueVisitors: acc.uniqueVisitors + s.uniqueVisitors,
      totalSessions: acc.totalSessions + s.totalSessions,
      averageSessionDuration: Math.round((acc.averageSessionDuration + s.averageSessionDuration) / 2),
      bounceRate: (acc.bounceRate + s.bounceRate) / 2,
      topPages: [...acc.topPages, ...s.topPages].sort((a, b) => b.views - a.views).slice(0, 10),
      topReferrers: [...(acc.topReferrers ?? []), ...(s.topReferrers ?? [])].sort((a, b) => b.visits - a.visits).slice(0, 10),
      deviceBreakdown: {
        mobile: (acc.deviceBreakdown?.mobile ?? 0) + (s.deviceBreakdown?.mobile ?? 0),
        tablet: (acc.deviceBreakdown?.tablet ?? 0) + (s.deviceBreakdown?.tablet ?? 0),
        desktop: (acc.deviceBreakdown?.desktop ?? 0) + (s.deviceBreakdown?.desktop ?? 0),
      },
      topCountries: [...(acc.topCountries ?? []), ...(s.topCountries ?? [])].sort((a, b) => b.count - a.count).slice(0, 10),
    }), base);
  };

  const current = compact(merged(currentList));
  const previous = compact(merged(previousList));

  const userPrompt = `Project: ${appId === '__all__' ? 'All projects' : appId}\nTimeframe: last ${days} day(s).\n\nCURRENT period:\n${JSON.stringify(current)}\n\nPREVIOUS period:\n${JSON.stringify(previous)}\n\nWrite ONE short paragraph (40-70 words) summarizing what's notable about the current period vs previous. Be concrete and specific.`;

  try {
    const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.4,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!aiRes.ok) {
      const errText = await aiRes.text();
      return NextResponse.json({ error: `OpenAI ${aiRes.status}: ${errText}` }, { status: 502 });
    }

    const data = await aiRes.json();
    const text: string = data?.choices?.[0]?.message?.content?.trim() ?? '';
    return NextResponse.json({ summary: text, generatedAt: Date.now(), model: MODEL });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 500 });
  }
}
