import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { ensureAnalyticsMetadataColumns } from '@/lib/analytics/storage';
import { requireReadApiKey } from '@/lib/public-api';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireReadApiKey(req.headers.get('authorization'));
  if (!auth.ok) return auth.response;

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
  let idx = 2;

  if (from) {
    conditions.push(`"lastSeenAt" >= $${idx}`);
    params.push(from);
    idx++;
  }
  if (to) {
    conditions.push(`"lastSeenAt" <= $${idx}`);
    params.push(to);
    idx++;
  }
  if (search) {
    conditions.push(`("userId" ILIKE $${idx} OR email ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx++;
  }

  const where = conditions.join(' AND ');

  const [usersRes, countRes] = await Promise.all([
    pool.query(
      `SELECT
         u.id,
         u."anonymousIds"[1] AS "anonymousId",
         u."userId",
         u.name,
         u.email,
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
         u."firstSeenAt",
         u."lastSeenAt"
       FROM analytics_users u
       LEFT JOIN LATERAL (
         SELECT s.country, s.city, s.region, s.postal, s.timezone, s.isp
         FROM analytics_sessions s
         WHERE s."analyticsUserId" = u.id
         ORDER BY s."lastActivityAt" DESC
         LIMIT 1
       ) latest ON true
       WHERE ${where}
       ORDER BY u."lastSeenAt" DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset],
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
}
