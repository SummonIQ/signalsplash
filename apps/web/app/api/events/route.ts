import { NextRequest, NextResponse } from 'next/server';
import { lookupIp } from '@/lib/analytics/ip-lookup';
import { APPS } from '@/lib/dashboard/apps';
import {
  INTERNAL_DASHBOARD_PATH_REGEX,
  SIGNALSPLASH_APP_ID,
  excludeInternalSignalSplashEventSql,
  isInternalDashboardPath,
} from '@/lib/dashboard/internal-activity';

export const runtime = 'nodejs';

interface RequestMetadata {
  requestUserAgent?: string;
  acceptLanguage?: string;
  secChUa?: string;
  secChUaMobile?: string;
  secChUaPlatform?: string;
  secFetchSite?: string;
  secFetchMode?: string;
  secFetchUser?: string;
}

// Publish to summon-stream (fire and forget)
async function publishToStream(appId: string, events: unknown[]) {
  const token = process.env.SUMMON_STREAM_PUBLISH_TOKEN;
  const host = process.env.SUMMON_STREAM_BASE_URL;
  const appKey = process.env.SUMMON_STREAM_APP_KEY;
  if (!token || !host || !appKey) return;
  try {
    await fetch(`${host}/apps/${appKey}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ channel: `private-analytics-${appId}`, event: 'analytics.events', data: { appId, events } }),
    });
    // also publish to aggregate channel
    await fetch(`${host}/apps/${appKey}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ channel: 'private-analytics-all', event: 'analytics.events', data: { appId, events } }),
    });
  } catch {}
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function getRequestHost(value: string | null) {
  if (!value) return null;

  try {
    return new URL(value).host;
  } catch {
    return value;
  }
}

function isLocalHost(value: string | null | undefined) {
  if (!value) return false;
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .split(':')[0];

  return (
    normalized === 'localhost'
    || normalized === '127.0.0.1'
    || normalized === '::1'
    || normalized === '0.0.0.0'
    || normalized.endsWith('.localhost')
  );
}

function getEventPageHost(event: unknown) {
  if (!event || typeof event !== 'object') return null;

  const context = 'context' in event ? event.context : null;
  if (!context || typeof context !== 'object') return null;

  const page = 'page' in context ? context.page : null;
  if (!page || typeof page !== 'object') return null;

  if ('host' in page && typeof page.host === 'string' && page.host.trim()) {
    return page.host;
  }

  if ('url' in page && typeof page.url === 'string' && page.url.trim()) {
    return getRequestHost(page.url);
  }

  return null;
}

function getEventPagePath(event: unknown) {
  if (!event || typeof event !== 'object') return null;

  const context = 'context' in event ? event.context : null;
  if (context && typeof context === 'object') {
    const page = 'page' in context ? context.page : null;
    if (page && typeof page === 'object' && 'path' in page && typeof page.path === 'string') {
      return page.path;
    }
  }

  const properties = 'properties' in event ? event.properties : null;
  if (properties && typeof properties === 'object') {
    if ('path' in properties && typeof properties.path === 'string') return properties.path;
    const page = 'page' in properties ? properties.page : null;
    if (page && typeof page === 'object' && 'path' in page && typeof page.path === 'string') {
      return page.path;
    }
  }

  return null;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { appId, events } = body;

    if (!appId || !Array.isArray(events) || events.length === 0) {
      return NextResponse.json({ error: 'Missing appId or events' }, { status: 400 });
    }

    const requestOriginHost = getRequestHost(req.headers.get('origin'));
    const requestRefererHost = getRequestHost(req.headers.get('referer'));
    const filteredEvents = events.filter((event) => {
      const eventPageHost = getEventPageHost(event);
      if (isLocalHost(eventPageHost ?? requestOriginHost ?? requestRefererHost)) return false;
      if (appId === SIGNALSPLASH_APP_ID && isInternalDashboardPath(getEventPagePath(event))) return false;
      return true;
    });

    if (filteredEvents.length === 0) {
      return NextResponse.json({ success: true, count: 0, ignored: events.length }, { headers: CORS_HEADERS });
    }

    const ip =
      req.headers.get('x-real-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      undefined;

    // Vercel provides these headers on production deployments
    const vercelCountry = req.headers.get('x-vercel-ip-country') ?? undefined;
    const vercelCity = req.headers.get('x-vercel-ip-city')
      ? decodeURIComponent(req.headers.get('x-vercel-ip-city')!)
      : undefined;
    const vercelRegion = req.headers.get('x-vercel-ip-country-region') ?? undefined;
    const vercelTimezone = req.headers.get('x-vercel-ip-timezone') ?? undefined;
    const vercelLatitude = req.headers.get('x-vercel-ip-latitude')
      ? parseFloat(req.headers.get('x-vercel-ip-latitude')!)
      : undefined;
    const vercelLongitude = req.headers.get('x-vercel-ip-longitude')
      ? parseFloat(req.headers.get('x-vercel-ip-longitude')!)
      : undefined;

    // Enrich with ipinfo.io when we have an IP — provides postal code, ISP, and fills
    // gaps when Vercel headers aren't present (e.g. local dev or non-Vercel proxies).
    const ipInfo = ip ? await lookupIp(ip) : {};

    const geoLocation = {
      country:   vercelCountry  ?? ipInfo.country,
      city:      vercelCity     ?? ipInfo.city,
      region:    vercelRegion   ?? ipInfo.region,
      latitude:  vercelLatitude  ?? ipInfo.latitude,
      longitude: vercelLongitude ?? ipInfo.longitude,
      timezone:  vercelTimezone  ?? ipInfo.timezone,
      postal:    ipInfo.postal,
      isp:       ipInfo.isp,
    };

    const requestMetadata: RequestMetadata = {
      requestUserAgent: req.headers.get('user-agent') ?? undefined,
      acceptLanguage: req.headers.get('accept-language') ?? undefined,
      secChUa: req.headers.get('sec-ch-ua') ?? undefined,
      secChUaMobile: req.headers.get('sec-ch-ua-mobile') ?? undefined,
      secChUaPlatform: req.headers.get('sec-ch-ua-platform') ?? undefined,
      secFetchSite: req.headers.get('sec-fetch-site') ?? undefined,
      secFetchMode: req.headers.get('sec-fetch-mode') ?? undefined,
      secFetchUser: req.headers.get('sec-fetch-user') ?? undefined,
    };

    const { addEvents } = await import('@/lib/analytics/storage');
    await addEvents(appId, filteredEvents, ip, geoLocation, requestMetadata);

    publishToStream(appId, filteredEvents).catch(() => {});

    return NextResponse.json({ success: true, count: filteredEvents.length, ignored: events.length - filteredEvents.length }, { headers: CORS_HEADERS });
  } catch (err) {
    console.error('[Analytics] Error processing event:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500, headers: CORS_HEADERS });
  }
}

export async function GET(req: NextRequest) {
  try {
    const { pool } = await import('@/lib/db/pool');
    const { searchParams } = new URL(req.url);
    const appId = searchParams.get('appId');
    const type = searchParams.get('type');
    const from = searchParams.get('from') ? Number(searchParams.get('from')) : undefined;
    const to = searchParams.get('to') ? Number(searchParams.get('to')) : undefined;
    const limit = Math.min(Number(searchParams.get('limit') ?? 500), 2000);
    const offset = Number(searchParams.get('offset') ?? 0);

    const conditions: string[] = [];
    const params: unknown[] = [];
    let i = 1;
    const visibleAppIds = APPS.map((app) => app.id);

    if (appId && appId !== '__all__') {
      if (!visibleAppIds.includes(appId)) {
        return NextResponse.json({ events: [], total: 0 });
      }
      conditions.push(`e."appId" = $${i++}`);
      params.push(appId);
    } else {
      conditions.push(`e."appId" = ANY($${i++}::text[])`);
      params.push(visibleAppIds);
    }

    conditions.push(excludeInternalSignalSplashEventSql('e', `$${i++}`));
    params.push(INTERNAL_DASHBOARD_PATH_REGEX);

    if (type) { conditions.push(`e.type = $${i++}`); params.push(type); }
    if (from) { conditions.push(`e.timestamp >= $${i++}`); params.push(from); }
    if (to) { conditions.push(`e.timestamp <= $${i++}`); params.push(to); }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRes = await pool.query(`SELECT COUNT(*) FROM analytics_events e ${where}`, params);
    const dataRes = await pool.query(
      `SELECT e.id, e.name, e.type, e.properties, e.context, e.timestamp,
              e."sessionId", e."anonymousId", e."anonymousId" AS anonymous_id,
              COALESCE(e."userId", u."userId") AS "userId",
              COALESCE(e."userId", u."userId") AS user_id,
              u.email AS "userEmail", u.name AS "userName",
              e."appId"
       FROM analytics_events e
       LEFT JOIN analytics_sessions s ON s.id = e."sessionId"
       LEFT JOIN analytics_users u ON u.id = s."analyticsUserId"
       ${where}
       ORDER BY e.timestamp DESC
       LIMIT $${i} OFFSET $${i + 1}`,
      [...params, limit, offset],
    );

    return NextResponse.json({
      events: dataRes.rows,
      total: parseInt(countRes.rows[0].count, 10),
    });
  } catch (err) {
    console.error('[Analytics] GET events error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
