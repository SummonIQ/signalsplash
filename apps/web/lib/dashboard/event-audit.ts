import { pool } from '@/lib/db/pool';
import {
  INTERNAL_DASHBOARD_PATH_REGEX,
  excludeInternalSignalSplashEventSql,
} from '@/lib/dashboard/internal-activity';

export interface PageWithoutEvents {
  path: string;
  title: string | null;
  views: number;
  trackEvents: number;
}

export interface EventAuditData {
  totalEvents: number;
  totalPageviews: number;
  totalTrackEvents: number;
  totalSessions: number;
  uniqueEventNames: string[];
  topPages: PageWithoutEvents[];
  hasIdentify: boolean;
  identifiedUsers: number;
  totalUsers: number;
}

export async function getEventAuditData(appId: string, from?: number, to?: number): Promise<EventAuditData> {
  const conditions: string[] = ['e."appId" = $1'];
  const params: unknown[] = [appId];
  conditions.push(excludeInternalSignalSplashEventSql('e', `$${params.length + 1}`));
  params.push(INTERNAL_DASHBOARD_PATH_REGEX);
  if (from) { conditions.push(`e.timestamp >= $${params.length + 1}`); params.push(from); }
  if (to) { conditions.push(`e.timestamp <= $${params.length + 1}`); params.push(to); }
  const where = conditions.join(' AND ');

  const [counts, uniqueNames, topPagesRes, identifyStats] = await Promise.all([
    pool.query(
      `SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE type = 'pageview')::int AS pageviews,
        COUNT(*) FILTER (WHERE type = 'track' OR type = 'click' OR type = 'custom')::int AS tracks,
        COUNT(DISTINCT "sessionId")::int AS sessions
       FROM analytics_events e
       WHERE ${where}`,
      params,
    ),
    pool.query(
      `SELECT DISTINCT name
       FROM analytics_events e
       WHERE ${where} AND name IS NOT NULL AND type IN ('track','click','custom')
       ORDER BY name ASC
       LIMIT 200`,
      params,
    ),
    pool.query(
      `WITH paths AS (
         SELECT
           e.context->'page'->>'path' AS path,
           e.context->'page'->>'title' AS title,
           e.type,
           e."sessionId"
         FROM analytics_events e
         WHERE ${where} AND e.context->'page'->>'path' IS NOT NULL
       )
       SELECT
         path,
         (ARRAY_AGG(title ORDER BY title NULLS LAST))[1] AS title,
         COUNT(*) FILTER (WHERE type = 'pageview')::int AS views,
         COUNT(*) FILTER (WHERE type IN ('track','click','custom'))::int AS "trackEvents"
       FROM paths
       GROUP BY path
       ORDER BY views DESC
       LIMIT 50`,
      params,
    ),
    pool.query(
      `SELECT
        COUNT(DISTINCT "anonymousId")::int AS total,
        COUNT(DISTINCT "userId") FILTER (WHERE "userId" IS NOT NULL AND "userId" <> '')::int AS identified
       FROM analytics_events e
       WHERE ${where}`,
      params,
    ),
  ]);

  return {
    totalEvents: Number(counts.rows[0]?.total ?? 0),
    totalPageviews: Number(counts.rows[0]?.pageviews ?? 0),
    totalTrackEvents: Number(counts.rows[0]?.tracks ?? 0),
    totalSessions: Number(counts.rows[0]?.sessions ?? 0),
    uniqueEventNames: uniqueNames.rows.map((r) => r.name as string),
    topPages: topPagesRes.rows.map((r) => ({
      path: r.path,
      title: r.title,
      views: Number(r.views),
      trackEvents: Number(r.trackEvents),
    })),
    hasIdentify: Number(identifyStats.rows[0]?.identified ?? 0) > 0,
    identifiedUsers: Number(identifyStats.rows[0]?.identified ?? 0),
    totalUsers: Number(identifyStats.rows[0]?.total ?? 0),
  };
}

export type SuggestionImpact = 'high' | 'medium' | 'low';
export type SuggestionCategory =
  | 'foundation'
  | 'conversion'
  | 'engagement'
  | 'attribution'
  | 'identification'
  | 'product';

export interface TrackingSuggestion {
  id: string;
  title: string;
  category: SuggestionCategory;
  impact: SuggestionImpact;
  why: string;
  how: string;
  example?: string;
  evidence?: string;
}

interface ConversionConfig {
  aliases: string[];
  suggest: string;
  reason: string;
  pagePatterns: RegExp[];
}

const COMMON_CONVERSION_NAMES: Record<string, ConversionConfig> = {
  signup: {
    aliases: ['signup', 'sign_up', 'signed_up', 'registered', 'register', 'account_created', 'user_signup'],
    suggest: 'signup',
    reason: 'The single most important conversion to track for any SaaS or product. Tells you which traffic sources, content, and pages actually create users.',
    pagePatterns: [/\/sign[-_]?up/i, /\/register/i, /\/join/i, /\/create[-_]?account/i, /\/get[-_]?started/i],
  },
  signin: {
    aliases: ['signin', 'sign_in', 'login', 'logged_in', 'log_in'],
    suggest: 'signin',
    reason: 'Distinguishes returning users from new ones, powers retention cohort analysis, and detects login-flow friction.',
    pagePatterns: [/\/sign[-_]?in/i, /\/log[-_]?in/i, /\/auth(?:$|\/)/i],
  },
  subscribe: {
    aliases: ['subscribe', 'subscribed', 'plan_selected', 'checkout_completed', 'purchase'],
    suggest: 'subscribe',
    reason: 'The revenue moment. Without it you can\'t measure CAC, channel ROI, or A/B-test pricing changes.',
    pagePatterns: [/\/pricing/i, /\/plans?/i, /\/billing/i, /\/checkout/i, /\/subscribe/i, /\/upgrade/i, /\/buy/i],
  },
  contact: {
    aliases: ['contact', 'contacted_us', 'lead_submitted', 'demo_requested', 'demo_booked', 'form_submit'],
    suggest: 'contact_form_submit',
    reason: 'Captures inbound leads that don\'t self-serve — critical for sales-led products.',
    pagePatterns: [/\/contact/i, /\/get[-_]in[-_]touch/i, /\/demo/i, /\/talk[-_]to/i, /\/sales/i, /\/support/i, /\/help/i],
  },
  cta_click: {
    aliases: ['cta_click', 'cta_clicked', 'hero_cta', 'primary_cta'],
    suggest: 'cta_click',
    reason: 'Funnel-narrowing signal between pageview and conversion. Pinpoints where users drop after engaging.',
    pagePatterns: [/^\/$/, /\/home$/i, /\/landing/i, /\/features?/i, /\/about/i, /\/product/i],
  },
};

function findEvidencePages(topPages: PageWithoutEvents[], patterns: RegExp[]): PageWithoutEvents[] {
  return topPages.filter((p) => patterns.some((rx) => rx.test(p.path)));
}

export interface CodeEvidence {
  trackEvents: string[];
  hasIdentify: boolean;
}

export function buildTrackingSuggestions(data: EventAuditData, code?: CodeEvidence): TrackingSuggestion[] {
  const out: TrackingSuggestion[] = [];
  const observed = new Set(data.uniqueEventNames.map((n) => n.toLowerCase()));
  const inCode = new Set((code?.trackEvents ?? []).map((n) => n.toLowerCase()));
  // Treat code-detected events as "covered" — implemented but not yet observed
  // is not a missing-tracking issue, just a not-yet-fired-in-this-window issue.
  const names = new Set([...observed, ...inCode]);
  const identifyCovered = data.hasIdentify || (code?.hasIdentify ?? false);

  // Foundation — no events tracked at all
  if (data.totalTrackEvents === 0 && data.totalPageviews > 0) {
    out.push({
      id: 'foundation-no-events',
      title: 'You\'re only tracking pageviews',
      category: 'foundation',
      impact: 'high',
      why: 'Pageviews tell you what people see, but not what they do. Without explicit track() calls you can\'t answer the questions that drive product decisions: did anyone click the new CTA? How many users finished onboarding? Which signup variant won?',
      how: 'Add SignalSplash track() calls on every meaningful interaction — CTA clicks, form submissions, feature usage, conversions.',
      example: `track('cta_click', { location: 'hero', label: 'Start free trial' });`,
      evidence: `${data.totalPageviews.toLocaleString()} pageviews · 0 track events`,
    });
  } else if (data.totalEvents === 0) {
    out.push({
      id: 'foundation-nothing',
      title: 'Install the SDK',
      category: 'foundation',
      impact: 'high',
      why: 'No events have been received yet. Once installed, SignalSplash automatically captures pageviews, sessions, web vitals, and clicks — and you can layer custom track() calls on top.',
      how: 'Install @summoniq/signalsplash-client-sdk and initialize it on your app entry point.',
      example: `import { SignalSplash } from '@summoniq/signalsplash-client-sdk';\nnew SignalSplash({ writeKey: 'wk_...' });`,
    });
    return out;
  }

  // Identification
  if (!identifyCovered) {
    out.push({
      id: 'identify',
      title: 'Identify your users',
      category: 'identification',
      impact: 'high',
      why: 'Without identify() every visitor is an anonymous device — you can\'t connect signups across browsers, segment by plan, or spot specific users churning. Identifying users unlocks per-user retention, reveals who your power users are, and lets support pull a session timeline by email.',
      how: 'Call identify() right after signup and login with a stable user id and traits.',
      example: `identify(user.id, { email: user.email, plan: user.plan, createdAt: user.createdAt });`,
      evidence: `0 identified users · ${data.totalUsers.toLocaleString()} anonymous devices`,
    });
  } else if (!code?.hasIdentify && data.identifiedUsers / Math.max(data.totalUsers, 1) < 0.2) {
    out.push({
      id: 'identify-low-coverage',
      title: 'Most visitors are still anonymous',
      category: 'identification',
      impact: 'medium',
      why: 'Only a small fraction of your sessions are tied to a user. That\'s expected for marketing pages, but inside the app every authenticated user should be identified — otherwise you lose cross-device continuity.',
      how: 'Call identify() on every authenticated route, not just at signup. Re-identify on app load if a session is restored.',
      evidence: `${data.identifiedUsers.toLocaleString()} of ${data.totalUsers.toLocaleString()} users identified (${Math.round((data.identifiedUsers / Math.max(data.totalUsers, 1)) * 100)}%)`,
    });
  }

  // Common conversion events — only suggest when there's page-path evidence the
  // feature actually exists on the site. Avoids hallucinating events for things
  // the user doesn't have (e.g., contact form on a site with no /contact page).
  for (const cfg of Object.values(COMMON_CONVERSION_NAMES)) {
    const has = cfg.aliases.some((a) => names.has(a.toLowerCase()) || [...names].some((n) => n.includes(a)));
    if (has) continue;
    const evidencePages = findEvidencePages(data.topPages, cfg.pagePatterns);
    if (evidencePages.length === 0) continue;
    out.push({
      id: `conversion-${cfg.suggest}`,
      title: `Track \`${cfg.suggest}\``,
      category: 'conversion',
      impact: cfg.suggest === 'subscribe' ? 'high' : 'medium',
      why: cfg.reason,
      how: `Call track('${cfg.suggest}', { … }) at the moment the action completes server-side or in a confirmation handler.`,
      example: `track('${cfg.suggest}', { source: 'landing', plan: 'pro' });`,
      evidence: `Detected on: ${evidencePages.slice(0, 3).map((p) => p.path).join(', ')}${evidencePages.length > 3 ? '…' : ''}`,
    });
  }

  // High-traffic pages without any track events
  const popularSilent = data.topPages
    .filter((p) => p.views >= 5 && p.trackEvents === 0)
    .slice(0, 5);
  if (popularSilent.length > 0) {
    const total = popularSilent.reduce((s, p) => s + p.views, 0);
    out.push({
      id: 'silent-pages',
      title: 'High-traffic pages have no events',
      category: 'engagement',
      impact: 'medium',
      why: 'These pages get steady traffic but don\'t emit a single track() call. You see the visit but not the outcome — making it impossible to know if the page converts, where people click, or which variants perform.',
      how: 'For each page, identify the primary action (CTA, form, link) and instrument a track() call. Even one event per page transforms it from a black box into a measurable funnel step.',
      evidence: popularSilent.map((p) => `${p.path} (${p.views} views)`).join(' · ') + (popularSilent.length === 5 && data.topPages.filter((p) => p.views >= 5 && p.trackEvents === 0).length > 5 ? '…' : ''),
      example: `track('cta_click', { page: window.location.pathname, target: 'pricing' });`,
    });
    void total;
  }

  // Attribution
  if (!names.has('utm_landing') && !names.has('campaign_landing') && data.totalPageviews > 50) {
    out.push({
      id: 'attribution',
      title: 'Capture campaign attribution explicitly',
      category: 'attribution',
      impact: 'low',
      why: 'UTMs are recorded on the first pageview, but a dedicated `campaign_landing` event lets you fire downstream conversions with the same campaign id attached — making channel ROI calculations exact.',
      how: 'On the first pageview where utm_source is present, fire a track() event echoing the UTM parameters.',
      example: `if (params.get('utm_source')) {\n  track('campaign_landing', {\n    source: params.get('utm_source'),\n    medium: params.get('utm_medium'),\n    campaign: params.get('utm_campaign'),\n  });\n}`,
    });
  }

  // Product engagement
  const hasFeatureUsage = [...names].some((n) =>
    n.startsWith('feature_') || n.includes('used') || n.includes('opened') || n.includes('viewed_'),
  );
  if (!hasFeatureUsage && data.totalTrackEvents > 0) {
    out.push({
      id: 'product-feature-usage',
      title: 'Track core feature usage',
      category: 'product',
      impact: 'medium',
      why: 'Feature-level events are how you find your activation moment — the action that predicts long-term retention. Without them you can\'t answer "what do retained users do that churned users don\'t?"',
      how: 'For each top-level feature, fire one event when it\'s used. Keep names consistent: `feature_<name>_used`.',
      example: `track('feature_export_used', { format: 'csv', rows: 1240 });`,
    });
  }

  return out.sort((a, b) => {
    const order = { high: 0, medium: 1, low: 2 };
    return order[a.impact] - order[b.impact];
  });
}
