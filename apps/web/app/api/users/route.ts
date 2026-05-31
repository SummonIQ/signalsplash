import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { ensureAnalyticsMetadataColumns } from '@/lib/analytics/storage';
import {
  INTERNAL_DASHBOARD_PATH_REGEX,
  SIGNALSPLASH_APP_ID,
  excludeInternalSignalSplashEventSql,
  excludeInternalSignalSplashSessionSql,
} from '@/lib/dashboard/internal-activity';

export const runtime = 'nodejs';

const UPGRADE_INTENT_EVENTS = [
  'upgrade_cta_viewed',
  'upgrade_cta_clicked',
  'plan_limit_reached',
  'locked_feature_clicked',
  'checkout_started',
  'checkout_completed',
];

export async function GET(req: NextRequest) {
  try {
    await ensureAnalyticsMetadataColumns();

    const { searchParams } = new URL(req.url);
    const appId = searchParams.get('appId');

    if (!appId) {
      return NextResponse.json({ error: 'appId is required' }, { status: 400 });
    }

    const from = searchParams.get('from') ? Number(searchParams.get('from')) : undefined;
    const to = searchParams.get('to') ? Number(searchParams.get('to')) : undefined;
    const search = searchParams.get('search') || undefined;
    const limit = searchParams.get('limit') ? Number(searchParams.get('limit')) : 50;
    const offset = searchParams.get('offset') ? Number(searchParams.get('offset')) : 0;

    const conditions = ['"appId" = $1'];
    const params: (string | number)[] = [appId];
    const intentTime: string[] = [];
    let idx = 2;
    const internalAppParam = idx++;
    const internalPathParam = idx++;
    conditions.push(
      `($1 <> $${internalAppParam} OR EXISTS (
        SELECT 1
        FROM analytics_sessions s_visible
        WHERE s_visible."analyticsUserId" = analytics_users.id
          AND ${excludeInternalSignalSplashSessionSql('s_visible', `$${internalPathParam}`)}
      ))`,
    );
    params.push(SIGNALSPLASH_APP_ID, INTERNAL_DASHBOARD_PATH_REGEX);

    if (from) {
      conditions.push(`"lastSeenAt" >= $${idx}`);
      intentTime.push(`e.timestamp >= $${idx}`);
      params.push(from);
      idx++;
    }
    if (to) {
      conditions.push(`"lastSeenAt" <= $${idx}`);
      intentTime.push(`e.timestamp <= $${idx}`);
      params.push(to);
      idx++;
    }
    if (search) {
      conditions.push(`("userId" ILIKE $${idx} OR email ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }

    const where = conditions.join(' AND ');
    const upgradeEventsParam = params.length + 1;
    const limitParam = params.length + 2;
    const offsetParam = params.length + 3;
    const intentTimeWhere = intentTime.length ? ` AND ${intentTime.join(' AND ')}` : '';

    const [usersRes, countRes] = await Promise.all([
      pool.query(
        `SELECT
           u.id,
           u."anonymousIds"[1] AS "anonymousId",
           u."userId",
           COALESCE(NULLIF(u.name, ''), NULLIF(u.traits->>'name', '')) AS name,
           COALESCE(NULLIF(u.email, ''), NULLIF(u.traits->>'email', '')) AS email,
           u.fingerprint,
           u."userAgent",
           u."requestUserAgent",
           u."acceptLanguage",
           u."trafficType",
           u."trafficName",
           u."isAutomated",
           u."sessionCount",
           u."totalPageViews",
           u."deviceType",
           u.browser,
           u.os,
           COALESCE(latest.country, u.country) AS country,
           latest.city,
           latest.region,
           latest.postal,
           latest.timezone,
           latest.isp,
           COALESCE(intent."upgradeIntentEvents", 0) AS "upgradeIntentEvents",
           COALESCE(intent."planLimitEvents", 0) AS "planLimitEvents",
           COALESCE(intent."lockedFeatureEvents", 0) AS "lockedFeatureEvents",
           COALESCE(intent."checkoutStartedEvents", 0) AS "checkoutStartedEvents",
           intent."upgradeIntentLastSeenAt",
           u."firstSeenAt",
           u."lastSeenAt"
         FROM analytics_users u
         LEFT JOIN LATERAL (
           SELECT s.country, s.city, s.region, s.postal, s.timezone, s.isp
           FROM analytics_sessions s
           WHERE s."analyticsUserId" = u.id
             AND ${excludeInternalSignalSplashSessionSql('s', `$${internalPathParam}`)}
           ORDER BY s."lastActivityAt" DESC
           LIMIT 1
         ) latest ON true
         LEFT JOIN LATERAL (
           SELECT
             COUNT(*)::int AS "upgradeIntentEvents",
             COUNT(*) FILTER (WHERE e.name = 'plan_limit_reached')::int AS "planLimitEvents",
             COUNT(*) FILTER (WHERE e.name = 'locked_feature_clicked')::int AS "lockedFeatureEvents",
             COUNT(*) FILTER (WHERE e.name = 'checkout_started')::int AS "checkoutStartedEvents",
             MAX(e.timestamp)::bigint AS "upgradeIntentLastSeenAt"
           FROM analytics_sessions s_intent
           JOIN analytics_events e ON e."sessionId" = s_intent.id
           WHERE s_intent."analyticsUserId" = u.id
             AND e."appId" = u."appId"
             AND e.name = ANY($${upgradeEventsParam}::text[])
             AND ${excludeInternalSignalSplashSessionSql('s_intent', `$${internalPathParam}`)}
             AND ${excludeInternalSignalSplashEventSql('e', `$${internalPathParam}`)}
             ${intentTimeWhere}
         ) intent ON true
         WHERE ${where.replaceAll('analytics_users.', 'u.')}
         ORDER BY u."lastSeenAt" DESC
         LIMIT $${limitParam} OFFSET $${offsetParam}`,
        [...params, UPGRADE_INTENT_EVENTS, limit, offset],
      ),
      pool.query(
        `SELECT COUNT(*)::int AS total FROM analytics_users WHERE ${where}`,
        params,
      ),
    ]);

    return NextResponse.json({
      users: usersRes.rows,
      total: countRes.rows[0]?.total ?? 0,
    });
  } catch (err) {
    console.error('[Analytics] getUsers error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
