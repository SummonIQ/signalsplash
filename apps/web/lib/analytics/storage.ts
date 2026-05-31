import { pool } from '@/lib/db/pool';
import { APPS } from '@/lib/dashboard/apps';
import {
  INTERNAL_DASHBOARD_PATH_REGEX,
  excludeInternalSignalSplashEventSql,
  excludeInternalSignalSplashSessionSql,
} from '@/lib/dashboard/internal-activity';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface IncomingEvent {
  id: string;
  appId: string;
  sessionId: string;
  anonymousId: string;
  userId?: string;
  name: string;
  type: string;
  properties?: Record<string, unknown>;
  timestamp: number;
  context: {
    page: { url: string; path: string; title: string; referrer: string; search: string; hash: string; host: string };
    device: { screenWidth: number; screenHeight: number; viewportWidth: number; viewportHeight: number; devicePixelRatio: number; deviceType: 'mobile' | 'tablet' | 'desktop'; language: string; timezone: string; touchEnabled: boolean; os?: string; connection?: string };
    campaign?: { source?: string; medium?: string; campaign?: string; term?: string; content?: string };
    location?: { country?: string; region?: string; city?: string; latitude?: number; longitude?: number };
    request?: {
      userAgent?: string;
      acceptLanguage?: string;
      secChUa?: string;
      secChUaMobile?: string;
      secChUaPlatform?: string;
      secFetchSite?: string;
      secFetchMode?: string;
      secFetchUser?: string;
    };
    traffic?: {
      type: 'human' | 'automation' | 'crawler' | 'ai' | 'monitoring' | 'unknown';
      name?: string | null;
      isAutomated: boolean;
    };
    userAgent?: string;
    sdkVersion: string;
  };
}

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

type TrafficType = 'human' | 'automation' | 'crawler' | 'ai' | 'monitoring' | 'unknown';

interface TrafficClassification {
  type: TrafficType;
  name: string | null;
  isAutomated: boolean;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function extractFingerprint(anonymousId: string): string {
  return anonymousId.split('-').slice(0, 2).join('-') || anonymousId;
}

function getBrowser(ua?: string): string {
  if (!ua) return 'Unknown';
  if (ua.includes('Edg/')) return 'Edge';
  if (ua.includes('Chrome/') && !ua.includes('Chromium/')) return 'Chrome';
  if (ua.includes('Firefox/')) return 'Firefox';
  if (ua.includes('Safari/') && !ua.includes('Chrome/')) return 'Safari';
  if (ua.includes('OPR/') || ua.includes('Opera/')) return 'Opera';
  return 'Other';
}

function getOS(ua?: string): string {
  if (!ua) return 'Unknown';
  if (/windows/i.test(ua)) return 'Windows';
  if (/macintosh|mac os x/i.test(ua)) return 'macOS';
  if (/iphone|ipad|ipod/i.test(ua)) return 'iOS';
  if (/android/i.test(ua)) return 'Android';
  if (/linux/i.test(ua)) return 'Linux';
  if (/cros/i.test(ua)) return 'ChromeOS';
  return 'Other';
}

function normalizeAcquisitionHost(value: string | null | undefined): string | null {
  const raw = value?.trim().toLowerCase();
  if (!raw) return null;

  try {
    const url = new URL(raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`);
    return url.hostname.replace(/^www\./, '').replace(/:\d+$/, '') || null;
  } catch {
    return raw.replace(/^https?:\/\//, '').split('/')[0]?.replace(/^www\./, '').replace(/:\d+$/, '') || null;
  }
}

const TRAFFIC_RULES: Array<{ type: Exclude<TrafficType, 'human' | 'unknown'>; name: string; pattern: RegExp }> = [
  { type: 'ai', name: 'ChatGPT User', pattern: /\bchatgpt-user\b/i },
  { type: 'ai', name: 'GPTBot', pattern: /\bgptbot\b/i },
  { type: 'ai', name: 'OAI SearchBot', pattern: /\boai-searchbot\b/i },
  { type: 'ai', name: 'ClaudeBot', pattern: /\bclaudebot\b/i },
  { type: 'ai', name: 'Anthropic AI', pattern: /\banthropic-ai\b/i },
  { type: 'ai', name: 'Perplexity', pattern: /\bperplexity(bot|user)?\b/i },
  { type: 'automation', name: 'Headless Chrome', pattern: /\bheadlesschrome\b/i },
  { type: 'automation', name: 'Playwright', pattern: /\bplaywright\b/i },
  { type: 'automation', name: 'Puppeteer', pattern: /\bpuppeteer\b/i },
  { type: 'automation', name: 'Selenium', pattern: /\bselenium\b/i },
  { type: 'monitoring', name: 'Pingdom', pattern: /\bpingdom\b/i },
  { type: 'monitoring', name: 'StatusCake', pattern: /\bstatuscake\b/i },
  { type: 'monitoring', name: 'Better Uptime', pattern: /\bbetter uptime\b/i },
  { type: 'monitoring', name: 'Datadog Synthetics', pattern: /\bdatadog synthetics\b/i },
  { type: 'crawler', name: 'Googlebot', pattern: /\bgooglebot\b/i },
  { type: 'crawler', name: 'Bingbot', pattern: /\bbingbot\b/i },
  { type: 'crawler', name: 'DuckDuckBot', pattern: /\bduckduckbot\b/i },
  { type: 'crawler', name: 'Applebot', pattern: /\bapplebot\b/i },
  { type: 'crawler', name: 'YandexBot', pattern: /\byandex(bot)?\b/i },
  { type: 'crawler', name: 'AhrefsBot', pattern: /\bahrefsbot\b/i },
  { type: 'crawler', name: 'SemrushBot', pattern: /\bsemrushbot\b/i },
  { type: 'crawler', name: 'MJ12bot', pattern: /\bmj12bot\b/i },
  { type: 'crawler', name: 'DotBot', pattern: /\bdotbot\b/i },
  { type: 'crawler', name: 'Bytespider', pattern: /\bbytespider\b/i },
  { type: 'crawler', name: 'Facebook External Hit', pattern: /\bfacebookexternalhit\b/i },
  { type: 'crawler', name: 'Slackbot', pattern: /\bslackbot\b/i },
  { type: 'crawler', name: 'Discordbot', pattern: /\bdiscordbot\b/i },
  { type: 'crawler', name: 'LinkedInBot', pattern: /\blinkedinbot\b/i },
  { type: 'crawler', name: 'Twitterbot', pattern: /\btwitterbot\b/i },
  { type: 'crawler', name: 'WhatsApp', pattern: /\bwhatsapp\b/i },
  { type: 'crawler', name: 'SkypeUriPreview', pattern: /\bskypeuripreview\b/i },
  { type: 'crawler', name: 'Crawler', pattern: /\b(bot|crawler|spider|slurp|preview)\b/i },
];

let analyticsMetadataReady: Promise<void> | null = null;

function compactMetadata(metadata?: RequestMetadata) {
  if (!metadata) return null;

  const entries = Object.entries(metadata).filter(([, value]) => Boolean(value?.trim()));
  if (entries.length === 0) return null;

  return Object.fromEntries(entries);
}

function classifyTraffic(reportedUserAgent: string | undefined, requestMetadata?: RequestMetadata): TrafficClassification {
  const requestUserAgent = requestMetadata?.requestUserAgent?.trim();
  const secChUa = requestMetadata?.secChUa?.trim();
  const signal = [requestUserAgent, reportedUserAgent, secChUa].filter(Boolean).join(' ');

  if (!signal) {
    return { type: 'unknown', name: null, isAutomated: false };
  }

  for (const rule of TRAFFIC_RULES) {
    if (rule.pattern.test(signal)) {
      return { type: rule.type, name: rule.name, isAutomated: true };
    }
  }

  return { type: 'human', name: null, isAutomated: false };
}

function addEventVisibilityFilter(conditions: string[], params: unknown[], alias = 'e') {
  conditions.push(excludeInternalSignalSplashEventSql(alias, `$${params.length + 1}`));
  params.push(INTERNAL_DASHBOARD_PATH_REGEX);
}

function addSessionVisibilityFilter(conditions: string[], params: unknown[], alias = 's') {
  conditions.push(excludeInternalSignalSplashSessionSql(alias, `$${params.length + 1}`));
  params.push(INTERNAL_DASHBOARD_PATH_REGEX);
}

export async function ensureAnalyticsMetadataColumns() {
  if (!analyticsMetadataReady) {
    analyticsMetadataReady = pool.query(`
      ALTER TABLE analytics_sessions ADD COLUMN IF NOT EXISTS "requestUserAgent" TEXT;
      ALTER TABLE analytics_sessions ADD COLUMN IF NOT EXISTS "acceptLanguage" TEXT;
      ALTER TABLE analytics_sessions ADD COLUMN IF NOT EXISTS "userAgentHints" JSONB;
      ALTER TABLE analytics_sessions ADD COLUMN IF NOT EXISTS "trafficType" TEXT;
      ALTER TABLE analytics_sessions ADD COLUMN IF NOT EXISTS "trafficName" TEXT;
      ALTER TABLE analytics_sessions ADD COLUMN IF NOT EXISTS "isAutomated" BOOLEAN NOT NULL DEFAULT FALSE;

      ALTER TABLE analytics_users ADD COLUMN IF NOT EXISTS "requestUserAgent" TEXT;
      ALTER TABLE analytics_users ADD COLUMN IF NOT EXISTS "acceptLanguage" TEXT;
      ALTER TABLE analytics_users ADD COLUMN IF NOT EXISTS "userAgentHints" JSONB;
      ALTER TABLE analytics_users ADD COLUMN IF NOT EXISTS "trafficType" TEXT;
      ALTER TABLE analytics_users ADD COLUMN IF NOT EXISTS "trafficName" TEXT;
      ALTER TABLE analytics_users ADD COLUMN IF NOT EXISTS "isAutomated" BOOLEAN NOT NULL DEFAULT FALSE;

      CREATE INDEX IF NOT EXISTS analytics_events_app_type_ts_idx
        ON analytics_events ("appId", type, timestamp DESC);
      CREATE INDEX IF NOT EXISTS analytics_events_app_name_ts_idx
        ON analytics_events ("appId", name, timestamp DESC);
      CREATE INDEX IF NOT EXISTS analytics_events_session_ts_idx
        ON analytics_events ("sessionId", timestamp DESC);
      CREATE INDEX IF NOT EXISTS analytics_sessions_app_started_idx
        ON analytics_sessions ("appId", "startedAt" DESC);
      CREATE INDEX IF NOT EXISTS analytics_sessions_app_last_activity_idx
        ON analytics_sessions ("appId", "lastActivityAt" DESC);
    `).then(() => undefined);
  }

  await analyticsMetadataReady;
}

// ─── User reconciliation ──────────────────────────────────────────────────────

async function reconcileUser(
  appId: string,
  anonymousId: string,
  userAgent: string | undefined,
  ipAddress: string | undefined,
  deviceType: string,
  country: string | undefined,
  timestamp: number,
  userId?: string,
  traits?: Record<string, unknown>,
  requestMetadata?: RequestMetadata,
): Promise<string> {
  await ensureAnalyticsMetadataColumns();

  const fingerprint = extractFingerprint(anonymousId);
  const browser = getBrowser(userAgent);
  const os = getOS(userAgent);
  const traitName = typeof traits?.name === 'string' ? traits.name.trim() || null : null;
  const traitEmail = typeof traits?.email === 'string' ? traits.email.trim() || null : null;
  const traffic = classifyTraffic(userAgent, requestMetadata);
  const requestUserAgent = requestMetadata?.requestUserAgent?.trim() || null;
  const acceptLanguage = requestMetadata?.acceptLanguage?.trim() || null;
  const userAgentHints = compactMetadata(requestMetadata);

  const byFp = await pool.query(
    'SELECT * FROM analytics_users WHERE "appId" = $1 AND fingerprint = $2 LIMIT 1',
    [appId, fingerprint],
  );

  if (byFp.rows.length > 0) {
    const user = byFp.rows[0];
    const anonIds: string[] = user.anonymousIds ?? [];
    const ips: string[] = user.ipAddresses ?? [];
    const updatedAnonIds = anonIds.includes(anonymousId) ? anonIds : [...anonIds, anonymousId];
    const updatedIps = ipAddress && !ips.includes(ipAddress) ? [...ips, ipAddress] : ips;
    const mergedTraits = traits ? { ...(user.traits ?? {}), ...traits } : undefined;
    const nextTraffic = traffic.isAutomated
      ? traffic
      : {
          type: (user.trafficType as TrafficType | null) ?? traffic.type,
          name: (user.trafficName as string | null) ?? traffic.name,
          isAutomated: Boolean(user.isAutomated),
        };

    await pool.query(
      `UPDATE analytics_users SET
        "anonymousIds" = $1, "ipAddresses" = $2, "lastSeenAt" = $3,
        "userAgent" = COALESCE($4, "userAgent"), "deviceType" = COALESCE($5, "deviceType"),
        country = COALESCE($6, country), browser = COALESCE($7, browser),
        os = COALESCE($8, os),
        "userId" = COALESCE($9, "userId"), traits = COALESCE($10::jsonb, traits),
        name = COALESCE($11, name),
        email = COALESCE($12, email),
        "requestUserAgent" = COALESCE($13, "requestUserAgent"),
        "acceptLanguage" = COALESCE($14, "acceptLanguage"),
        "userAgentHints" = COALESCE($15::jsonb, "userAgentHints"),
        "trafficType" = $16,
        "trafficName" = $17,
        "isAutomated" = $18,
        "updatedAt" = NOW()
       WHERE id = $19`,
      [updatedAnonIds, updatedIps, timestamp, userAgent, deviceType, country, browser, os,
        userId, mergedTraits ? JSON.stringify(mergedTraits) : null,
        traitName, traitEmail,
        requestUserAgent, acceptLanguage, userAgentHints ? JSON.stringify(userAgentHints) : null,
        nextTraffic.type, nextTraffic.name, nextTraffic.isAutomated || traffic.isAutomated, user.id],
    );
    return user.id as string;
  }

  if (ipAddress && userAgent) {
    const byIp = await pool.query(
      `SELECT * FROM analytics_users WHERE "appId" = $1 AND $2 = ANY("ipAddresses") AND "userAgent" = $3 LIMIT 1`,
      [appId, ipAddress, userAgent],
    );
    if (byIp.rows.length > 0) {
      const user = byIp.rows[0];
      const anonIds: string[] = user.anonymousIds ?? [];
      const updatedAnonIds = anonIds.includes(anonymousId) ? anonIds : [...anonIds, anonymousId];
      const mergedTraits = traits ? { ...(user.traits ?? {}), ...traits } : undefined;
      const nextTraffic = traffic.isAutomated
        ? traffic
        : {
            type: (user.trafficType as TrafficType | null) ?? traffic.type,
            name: (user.trafficName as string | null) ?? traffic.name,
            isAutomated: Boolean(user.isAutomated),
          };
      await pool.query(
        `UPDATE analytics_users SET "anonymousIds" = $1, "lastSeenAt" = $2,
          "deviceType" = COALESCE($3, "deviceType"), country = COALESCE($4, country),
          browser = COALESCE($5, browser), os = COALESCE($6, os),
          "userId" = COALESCE($7, "userId"), traits = COALESCE($8::jsonb, traits),
          name = COALESCE($9, name), email = COALESCE($10, email),
          "requestUserAgent" = COALESCE($11, "requestUserAgent"),
          "acceptLanguage" = COALESCE($12, "acceptLanguage"),
          "userAgentHints" = COALESCE($13::jsonb, "userAgentHints"),
          "trafficType" = $14,
          "trafficName" = $15,
          "isAutomated" = $16,
          "updatedAt" = NOW()
         WHERE id = $17`,
        [updatedAnonIds, timestamp, deviceType, country, browser, os, userId,
          mergedTraits ? JSON.stringify(mergedTraits) : null,
          traitName, traitEmail,
          requestUserAgent, acceptLanguage, userAgentHints ? JSON.stringify(userAgentHints) : null,
          nextTraffic.type, nextTraffic.name, nextTraffic.isAutomated || traffic.isAutomated, user.id],
      );
      return user.id as string;
    }
  }

  const newId = generateId();
  await pool.query(
    `INSERT INTO analytics_users (id, "appId", "userId", name, email, fingerprint, "anonymousIds", "userAgent",
      "ipAddresses", "firstSeenAt", "lastSeenAt", "sessionCount", "totalPageViews",
      "deviceType", country, browser, os, traits, "requestUserAgent", "acceptLanguage",
      "userAgentHints", "trafficType", "trafficName", "isAutomated", "updatedAt")
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,0,0,$12,$13,$14,$15,$16,$17,$18,$19::jsonb,$20,$21,$22,NOW())`,
    [newId, appId, userId ?? null, traitName, traitEmail, fingerprint, [anonymousId], userAgent ?? null,
      ipAddress ? [ipAddress] : [], timestamp, timestamp, deviceType, country ?? null,
      browser, os, traits ? JSON.stringify(traits) : null,
      requestUserAgent, acceptLanguage, userAgentHints ? JSON.stringify(userAgentHints) : null,
      traffic.type, traffic.name, traffic.isAutomated],
  );
  return newId;
}

// ─── addEvents ────────────────────────────────────────────────────────────────

export async function addEvents(
  appId: string,
  events: IncomingEvent[],
  ipAddress?: string,
  geoLocation?: {
    country?: string; city?: string; region?: string;
    latitude?: number; longitude?: number;
    timezone?: string; postal?: string; isp?: string;
  },
  requestMetadata?: RequestMetadata,
): Promise<void> {
  await ensureAnalyticsMetadataColumns();

  const now = Date.now();

  for (const event of events) {
    const ua = event.context?.userAgent;
    const deviceType = event.context?.device?.deviceType ?? 'desktop';
    const country = geoLocation?.country || event.context?.location?.country;
    const city = geoLocation?.city || event.context?.location?.city;
    const region = geoLocation?.region || event.context?.location?.region;
    const timezone = geoLocation?.timezone ?? (event.context?.device as { timezone?: string })?.timezone;
    const postal = geoLocation?.postal;
    const isp = geoLocation?.isp;
    const traffic = classifyTraffic(ua, requestMetadata);
    const userAgentHints = compactMetadata(requestMetadata);

    const enrichedContext = {
      ...event.context,
      request: {
        userAgent: requestMetadata?.requestUserAgent,
        acceptLanguage: requestMetadata?.acceptLanguage,
        secChUa: requestMetadata?.secChUa,
        secChUaMobile: requestMetadata?.secChUaMobile,
        secChUaPlatform: requestMetadata?.secChUaPlatform,
        secFetchSite: requestMetadata?.secFetchSite,
        secFetchMode: requestMetadata?.secFetchMode,
        secFetchUser: requestMetadata?.secFetchUser,
      },
      traffic: {
        type: traffic.type,
        name: traffic.name,
        isAutomated: traffic.isAutomated,
      },
      location: {
        country,
        city,
        region,
        latitude: geoLocation?.latitude ?? event.context?.location?.latitude,
        longitude: geoLocation?.longitude ?? event.context?.location?.longitude,
        timezone,
        postal,
        isp,
      },
    };

    const traits = event.type === 'identify' ? (event.properties as Record<string, unknown>) : undefined;

    const analyticsUserId = await reconcileUser(
      appId, event.anonymousId, ua, ipAddress, deviceType, country,
      event.timestamp, event.userId, traits, requestMetadata,
    );

    await pool.query(
      `INSERT INTO analytics_events (id,"appId","sessionId","anonymousId","userId",name,type,properties,context,timestamp,"receivedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11)
       ON CONFLICT (id) DO NOTHING`,
      [event.id, appId, event.sessionId, event.anonymousId, event.userId ?? null,
        event.name, event.type,
        event.properties ? JSON.stringify(event.properties) : null,
        JSON.stringify(enrichedContext), event.timestamp, now],
    );

    const existing = await pool.query(
      'SELECT * FROM analytics_sessions WHERE id = $1 LIMIT 1',
      [event.sessionId],
    );

    if (existing.rows.length > 0) {
      const sess = existing.rows[0];
      const newPv = event.type === 'pageview' ? sess.pageViews + 1 : sess.pageViews;
      const isHeartbeat = event.type === 'session_heartbeat';
      const nextDuration = isHeartbeat
        ? Number(sess.duration ?? 0)
        : event.timestamp - Number(sess.startedAt);
      await pool.query(
        `UPDATE analytics_sessions SET "lastActivityAt"=$1, "exitPage"=$2,
          duration=$3, "userId"=COALESCE($4,"userId"),
          "analyticsUserId"=COALESCE($5,"analyticsUserId"), "pageViews"=$6,
          country=COALESCE($7,country), city=COALESCE($8,city), region=COALESCE($9,region),
          timezone=COALESCE($10,timezone), postal=COALESCE($11,postal), isp=COALESCE($12,isp),
          "requestUserAgent"=COALESCE($13,"requestUserAgent"),
          "acceptLanguage"=COALESCE($14,"acceptLanguage"),
          "userAgentHints"=COALESCE($15::jsonb,"userAgentHints"),
          "trafficType"=$16, "trafficName"=$17, "isAutomated"=$18,
          "updatedAt"=NOW()
         WHERE id=$19`,
        [event.timestamp, event.context.page.path,
          nextDuration,
          event.userId ?? null, analyticsUserId, newPv,
          country ?? null, city ?? null, region ?? null,
          timezone ?? null, postal ?? null, isp ?? null,
          requestMetadata?.requestUserAgent ?? null,
          requestMetadata?.acceptLanguage ?? null,
          userAgentHints ? JSON.stringify(userAgentHints) : null,
          traffic.type, traffic.name, Boolean(sess.isAutomated) || traffic.isAutomated, event.sessionId],
      );
      if (event.type === 'pageview') {
        await pool.query(
          'UPDATE analytics_users SET "totalPageViews" = "totalPageViews" + 1 WHERE id = $1',
          [analyticsUserId],
        );
      }
    } else {
      await pool.query(
        `INSERT INTO analytics_sessions (id,"appId","anonymousId","userId","analyticsUserId",
          "startedAt","lastActivityAt","pageViews","entryPage","entryReferrer",
          "deviceType",country,city,region,browser,os,"userAgent","ipAddress",timezone,postal,isp,
          "requestUserAgent","acceptLanguage","userAgentHints","trafficType","trafficName","isAutomated","updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24::jsonb,$25,$26,$27,NOW())`,
        [event.sessionId, appId, event.anonymousId, event.userId ?? null, analyticsUserId,
          event.timestamp, event.timestamp, event.type === 'pageview' ? 1 : 0,
          event.context.page.path, event.context.page.referrer ?? '',
          deviceType, country ?? null, city ?? null, region ?? null,
          getBrowser(ua), getOS(ua), ua ?? null, ipAddress ?? null,
          timezone ?? null, postal ?? null, isp ?? null,
          requestMetadata?.requestUserAgent ?? null,
          requestMetadata?.acceptLanguage ?? null,
          userAgentHints ? JSON.stringify(userAgentHints) : null,
          traffic.type, traffic.name, traffic.isAutomated],
      );
      await pool.query(
        `UPDATE analytics_users SET "sessionCount" = "sessionCount" + 1${event.type === 'pageview' ? ', "totalPageViews" = "totalPageViews" + 1' : ''} WHERE id = $1`,
        [analyticsUserId],
      );
    }
  }
}

// ─── getSummary ───────────────────────────────────────────────────────────────

export async function getSummary(appId: string, from?: number, to?: number) {
  const eventTimeFilter = from && to ? `AND e.timestamp BETWEEN ${from} AND ${to}`
    : from ? `AND e.timestamp >= ${from}` : to ? `AND e.timestamp <= ${to}` : '';
  const sessionTimeFilter = from && to ? `AND s."startedAt" BETWEEN ${from} AND ${to}`
    : from ? `AND s."startedAt" >= ${from}` : to ? `AND s."startedAt" <= ${to}` : '';
  const eventVisibility = `AND ${excludeInternalSignalSplashEventSql('e', '$2')}`;
  const sessionVisibility = `AND ${excludeInternalSignalSplashSessionSql('s', '$2')}`;
  const eventParams = [appId, INTERNAL_DASHBOARD_PATH_REGEX];
  const sessionParams = [appId, INTERNAL_DASHBOARD_PATH_REGEX];

  const [pvRes, sessRes, topPagesRes, referrersRes, devicesRes, browsersRes, countriesRes, osRes, exitPagesRes] =
    await Promise.all([
      pool.query(
        `SELECT COUNT(*) as total_pv, COUNT(DISTINCT e."anonymousId") as unique_visitors
         FROM analytics_events e
         WHERE e."appId"=$1 AND e.type='pageview' ${eventVisibility} ${eventTimeFilter}`, eventParams),
      pool.query(
        `SELECT COUNT(*) as total_sessions, AVG(duration) as avg_duration,
                COUNT(CASE WHEN s."pageViews"=1 THEN 1 END)::float / NULLIF(COUNT(*),0) as bounce_rate
         FROM analytics_sessions s
         WHERE s."appId"=$1 ${sessionVisibility} ${sessionTimeFilter}`, sessionParams),
      pool.query(
        `SELECT e.context->'page'->>'path' as path, e.context->'page'->>'title' as title,
                e.context->'page'->>'host' as host,
                COUNT(*) as views, COUNT(DISTINCT e."anonymousId") as unique_views
         FROM analytics_events e
         WHERE e."appId"=$1 AND e.type='pageview' ${eventVisibility} ${eventTimeFilter}
         GROUP BY path,title,host ORDER BY views DESC LIMIT 10`, eventParams),
      pool.query(
        `SELECT e.context->'page'->>'referrer' as referrer, COUNT(*) as visits
         FROM analytics_events e
         WHERE e."appId"=$1 AND e.type='pageview' ${eventVisibility} ${eventTimeFilter}
           AND e.context->'page'->>'referrer' != ''
         GROUP BY referrer ORDER BY visits DESC LIMIT 50`, eventParams),
      pool.query(
        `SELECT s."deviceType", COUNT(*) as count
         FROM analytics_sessions s
         WHERE s."appId"=$1 ${sessionVisibility} ${sessionTimeFilter}
         GROUP BY s."deviceType"`, sessionParams),
      pool.query(
        `SELECT browser, COUNT(*) as count
         FROM analytics_sessions s
         WHERE s."appId"=$1 ${sessionVisibility} ${sessionTimeFilter}
         GROUP BY browser ORDER BY count DESC`, sessionParams),
      pool.query(
        `SELECT country, COUNT(*) as count
         FROM analytics_sessions s
         WHERE s."appId"=$1 AND country IS NOT NULL ${sessionVisibility} ${sessionTimeFilter}
         GROUP BY country ORDER BY count DESC LIMIT 10`, sessionParams),
      pool.query(
        `SELECT os, COUNT(*) as count
         FROM analytics_sessions s
         WHERE s."appId"=$1 AND os IS NOT NULL ${sessionVisibility} ${sessionTimeFilter}
         GROUP BY os ORDER BY count DESC`, sessionParams),
      pool.query(
        `SELECT s."exitPage" as path, COUNT(*) as exits
         FROM analytics_sessions s
         WHERE s."appId"=$1 AND s."exitPage" IS NOT NULL ${sessionVisibility} ${sessionTimeFilter}
         GROUP BY s."exitPage" ORDER BY exits DESC LIMIT 10`, sessionParams),
    ]);

  const pv = pvRes.rows[0];
  const sess = sessRes.rows[0];
  const totalSessions = parseInt(sess.total_sessions, 10);

  const deviceBreakdown: Record<string, number> = { mobile: 0, tablet: 0, desktop: 0 };
  const devices: { device_type: string; count: number }[] = [];
  for (const row of devicesRes.rows) {
    const dt = (row.deviceType ?? 'desktop').toLowerCase();
    deviceBreakdown[dt] = parseInt(row.count, 10);
    devices.push({ device_type: dt, count: parseInt(row.count, 10) });
  }

  return {
    totalPageViews: parseInt(pv.total_pv, 10),
    uniqueVisitors: parseInt(pv.unique_visitors, 10),
    totalSessions,
    averageSessionDuration: Math.round(parseFloat(sess.avg_duration ?? '0')),
    bounceRate: parseFloat(sess.bounce_rate ?? '0'),
    topPages: topPagesRes.rows.map((r) => ({
      path: r.path, title: r.title, host: r.host ?? null,
      views: parseInt(r.views, 10), uniqueViews: parseInt(r.unique_views, 10),
    })),
    topReferrers: referrersRes.rows.map((r) => ({
      referrer: r.referrer || 'Direct', visits: parseInt(r.visits, 10),
    })),
    topCountries: countriesRes.rows.map((r) => ({
      country: r.country, count: parseInt(r.count, 10),
      percentage: totalSessions ? Math.round((parseInt(r.count, 10) / totalSessions) * 100) : 0,
    })),
    deviceBreakdown,
    devices,
    browserBreakdown: Object.fromEntries(
      browsersRes.rows.map((r) => [r.browser?.toLowerCase() ?? 'other', parseInt(r.count, 10)])),
    osBreakdown: Object.fromEntries(
      osRes.rows.map((r) => [r.os?.toLowerCase() ?? 'other', parseInt(r.count, 10)])),
    topExitPages: exitPagesRes.rows.map((r) => ({
      path: r.path as string,
      exits: parseInt(r.exits, 10),
    })),
  };
}

export async function getSummaryComparison(appId: string, from: number, to: number) {
  const duration = to - from;
  const prevFrom = from - duration;
  const prevTo = from;
  const eventTimeFilter = `AND e.timestamp BETWEEN ${prevFrom} AND ${prevTo}`;
  const sessionTimeFilter = `AND s."startedAt" BETWEEN ${prevFrom} AND ${prevTo}`;
  const eventVisibility = `AND ${excludeInternalSignalSplashEventSql('e', '$2')}`;
  const sessionVisibility = `AND ${excludeInternalSignalSplashSessionSql('s', '$2')}`;
  const [pvRes, sessRes] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) as total_pv, COUNT(DISTINCT e."anonymousId") as unique_visitors
       FROM analytics_events e
       WHERE e."appId"=$1 AND e.type='pageview' ${eventVisibility} ${eventTimeFilter}`,
      [appId, INTERNAL_DASHBOARD_PATH_REGEX],
    ),
    pool.query(
      `SELECT COUNT(*) as total_sessions, AVG(duration) as avg_duration
       FROM analytics_sessions s
       WHERE s."appId"=$1 ${sessionVisibility} ${sessionTimeFilter}`,
      [appId, INTERNAL_DASHBOARD_PATH_REGEX],
    ),
  ]);
  return {
    totalPageViews: parseInt(pvRes.rows[0].total_pv, 10),
    uniqueVisitors: parseInt(pvRes.rows[0].unique_visitors, 10),
    totalSessions: parseInt(sessRes.rows[0].total_sessions, 10),
    averageSessionDuration: Math.round(parseFloat(sessRes.rows[0].avg_duration ?? '0')),
  };
}

// ─── getDailyStats ────────────────────────────────────────────────────────────

export async function getDailyStats(appId: string, from: number, to: number, tz = 'UTC') {
  // Validate timezone to prevent SQL injection — fall back to UTC
  const safeZone = /^[A-Za-z_/+-]+$/.test(tz) ? tz : 'UTC';

  const rangeMs = to - from;
  const useHourly = rangeMs <= 48 * 60 * 60 * 1000;
  const useMinute = rangeMs <= 2 * 60 * 60 * 1000;
  const bucketUnit = useMinute ? 'minute' : useHourly ? 'hour' : 'day';

  const res = await pool.query(
    `SELECT
       date_trunc('${bucketUnit}', to_timestamp(e.timestamp / 1000) AT TIME ZONE $5) as bucket,
       COUNT(*) as views,
       COUNT(DISTINCT e."anonymousId") as visitors
     FROM analytics_events e
     WHERE e."appId" = $1 AND e.type = 'pageview' AND e.timestamp BETWEEN $2 AND $3
       AND ${excludeInternalSignalSplashEventSql('e', '$4')}
     GROUP BY bucket
     ORDER BY bucket`,
    [appId, from, to, INTERNAL_DASHBOARD_PATH_REGEX, safeZone],
  );

  if (bucketUnit === 'day') {
    const byDay = new Map(res.rows.map((r) => {
      const d = new Date(r.bucket);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      return [key, { date: key, views: parseInt(r.views, 10), visitors: parseInt(r.visitors, 10) }];
    }));

    const nowInTz = new Date(new Date().toLocaleString('en-US', { timeZone: safeZone }));
    const todayKey = `${nowInTz.getFullYear()}-${String(nowInTz.getMonth() + 1).padStart(2, '0')}-${String(nowInTz.getDate()).padStart(2, '0')}`;
    const todayMs = new Date(todayKey + 'T00:00:00').getTime();

    const result = [];
    const start = new Date(from);
    start.setUTCHours(0, 0, 0, 0);
    const endMs = Math.min(to, todayMs);
    const msPerDay = 86400000;
    const totalDays = Math.min(Math.round((endMs - start.getTime()) / msPerDay) + 1, 90);

    for (let i = 0; i < totalDays; i++) {
      const d = new Date(start.getTime() + i * msPerDay);
      const key = d.toISOString().split('T')[0];
      result.push(byDay.get(key) ?? { date: key, views: 0, visitors: 0 });
    }
    return result;
  }

  // Hourly or minute bucketing — produce ISO strings, fill in zero buckets
  const stepMs = bucketUnit === 'minute' ? 60_000 : 3600_000;
  const truncate = (ms: number) => Math.floor(ms / stepMs) * stepMs;
  const byBucket = new Map(res.rows.map((r) => {
    const key = new Date(r.bucket).toISOString();
    return [key, { views: parseInt(r.views, 10), visitors: parseInt(r.visitors, 10) }];
  }));

  const startMs = truncate(from);
  const endMs = truncate(Math.min(to, Date.now()));
  const result = [];
  for (let t = startMs; t <= endMs; t += stepMs) {
    const key = new Date(t).toISOString();
    const row = byBucket.get(key);
    result.push({ date: key, views: row?.views ?? 0, visitors: row?.visitors ?? 0 });
  }
  return result;
}

export interface ActivityHeatmapPoint {
  day: number;
  hour: number;
  count: number;
}

export async function getActivityHeatmap(appId: string, from: number, to: number, tz = 'UTC') {
  const safeZone = /^[A-Za-z_/+-]+$/.test(tz) ? tz : 'UTC';

  const res = await pool.query(
    `SELECT
       EXTRACT(DOW FROM to_timestamp(e.timestamp / 1000) AT TIME ZONE $5)::int as day,
       EXTRACT(HOUR FROM to_timestamp(e.timestamp / 1000) AT TIME ZONE $5)::int as hour,
       COUNT(*) as count
     FROM analytics_events e
     WHERE e."appId" = $1 AND e.type = 'pageview' AND e.timestamp BETWEEN $2 AND $3
       AND ${excludeInternalSignalSplashEventSql('e', '$4')}
     GROUP BY day, hour
     ORDER BY day, hour`,
    [appId, from, to, INTERNAL_DASHBOARD_PATH_REGEX, safeZone],
  );

  return res.rows.map((row) => ({
    day: Number(row.day),
    hour: Number(row.hour),
    count: parseInt(row.count, 10),
  })) as ActivityHeatmapPoint[];
}

// ─── getEventFunnel ──────────────────────────────────────────────────────────

export interface FunnelStep {
  name: string;
  count: number;
}

export async function getEventFunnel(appId: string, from?: number, to?: number, limit = 6): Promise<FunnelStep[]> {
  const params: (string | number)[] = [appId];
  let where = `e."appId" = $1 AND e.type != 'pageview' AND e.type != 'session_heartbeat' AND e.type != 'web_vital' AND e.name != 'session_heartbeat' AND e.name != 'web_vital'`;
  params.push(INTERNAL_DASHBOARD_PATH_REGEX);
  where += ` AND ${excludeInternalSignalSplashEventSql('e', '$2')}`;
  if (from !== undefined && to !== undefined) {
    params.push(from, to);
    where += ` AND e.timestamp BETWEEN $${params.length - 1} AND $${params.length}`;
  }
  const res = await pool.query(
    `SELECT e.name, COUNT(*) as count
       FROM analytics_events e
      WHERE ${where}
      GROUP BY e.name
      ORDER BY count DESC
      LIMIT ${limit}`,
    params,
  );
  return res.rows.map((r) => ({ name: r.name as string, count: parseInt(r.count, 10) }));
}

export async function getAggregateEventFunnel(
  appIds: string[],
  from?: number,
  to?: number,
  limit = 6,
): Promise<FunnelStep[]> {
  if (appIds.length === 0) return [];

  const params: (string[] | string | number)[] = [appIds, INTERNAL_DASHBOARD_PATH_REGEX];
  let where = `e."appId" = ANY($1::text[]) AND e.type != 'pageview' AND e.type != 'session_heartbeat' AND e.type != 'web_vital' AND e.name != 'session_heartbeat' AND e.name != 'web_vital'`;
  where += ` AND ${excludeInternalSignalSplashEventSql('e', '$2')}`;
  if (from !== undefined && to !== undefined) {
    params.push(from, to);
    where += ` AND e.timestamp BETWEEN $${params.length - 1} AND $${params.length}`;
  }

  const res = await pool.query(
    `SELECT e.name, COUNT(*) as count
       FROM analytics_events e
      WHERE ${where}
      GROUP BY e.name
      ORDER BY count DESC
      LIMIT ${limit}`,
    params,
  );
  return res.rows.map((row) => ({ name: row.name as string, count: parseInt(row.count, 10) }));
}

// ─── getLiveSessions ─────────────────────────────────────────────────────────

export async function getLiveSessions(appId: string) {
  const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
  const res = await pool.query(
    `SELECT s.id, s."anonymousId", s."userId", s."pageViews", s."startedAt", s."lastActivityAt",
            s."entryPage", s."exitPage", s."entryReferrer", s."deviceType", s.country,
            s.city, s.region, s.browser, s.os, s.duration,
            (SELECT context->'page'->>'path' FROM analytics_events e
             WHERE e."sessionId" = s.id ORDER BY timestamp DESC LIMIT 1) as current_page,
            (SELECT context->'page'->>'title' FROM analytics_events e
             WHERE e."sessionId" = s.id ORDER BY timestamp DESC LIMIT 1) as current_title
     FROM analytics_sessions s
     WHERE s."appId" = $1 AND s."lastActivityAt" > $2
       AND ${excludeInternalSignalSplashSessionSql('s', '$3')}
     ORDER BY s."lastActivityAt" DESC
     LIMIT 100`,
    [appId, fiveMinutesAgo, INTERNAL_DASHBOARD_PATH_REGEX],
  );
  return { sessions: res.rows, count: res.rows.length };
}

// ─── getUserProfile ───────────────────────────────────────────────────────────

export async function getUserProfile(userId: string) {
  const [userRes, sessionsRes, recentEventsRes] = await Promise.all([
    pool.query(
      `SELECT id, "anonymousIds"[1] as "anonymousId", "userId", name, email, "sessionCount", "totalPageViews",
              "deviceType",
              COALESCE(
                (
                  SELECT s.country
                  FROM analytics_sessions s
                  WHERE s."analyticsUserId" = analytics_users.id AND s.country IS NOT NULL
                  ORDER BY s."lastActivityAt" DESC
                  LIMIT 1
                ),
                country
              ) as country,
              (
                SELECT s.city
                FROM analytics_sessions s
                WHERE s."analyticsUserId" = analytics_users.id AND s.city IS NOT NULL
                ORDER BY s."lastActivityAt" DESC
                LIMIT 1
              ) as city,
              (
                SELECT s.region
                FROM analytics_sessions s
                WHERE s."analyticsUserId" = analytics_users.id AND s.region IS NOT NULL
                ORDER BY s."lastActivityAt" DESC
                LIMIT 1
              ) as region,
              "lastSeenAt", "firstSeenAt", "appId"
       FROM analytics_users WHERE id = $1 LIMIT 1`, [userId]),
    pool.query(
      `SELECT s.*, u.email AS "userEmail", u.name AS "userName"
       FROM analytics_sessions s
       LEFT JOIN analytics_users u ON u.id = s."analyticsUserId"
       WHERE s."analyticsUserId" = $1
       ORDER BY s."startedAt" DESC LIMIT 20`, [userId]),
    pool.query(
      `SELECT e.id, e.name, e.type, e.timestamp,
              e.context->'page'->>'path' as path,
              e.context->'page'->>'title' as title,
              e."sessionId"
       FROM analytics_events e
       JOIN analytics_sessions s ON s.id = e."sessionId"
       WHERE s."analyticsUserId" = $1
       ORDER BY e.timestamp DESC LIMIT 100`, [userId]),
  ]);
  return {
    user: userRes.rows[0] ?? null,
    sessions: sessionsRes.rows,
    recentEvents: recentEventsRes.rows,
  };
}

// ─── getClickstream ───────────────────────────────────────────────────────────

export async function getClickstream(sessionId: string) {
  const res = await pool.query(
    `SELECT id, name, type, properties,
            context->'page'->>'path' as path,
            context->'page'->>'url' as url,
            context->'page'->>'title' as title,
            context->'page'->>'referrer' as referrer,
            timestamp
     FROM analytics_events
     WHERE "sessionId" = $1
     ORDER BY timestamp ASC`,
    [sessionId],
  );
  return { events: res.rows };
}

// ─── getSeoPages ──────────────────────────────────────────────────────────────

export interface SeoPageRow {
  path: string;
  title: string | null;
  description: string | null;
  canonical: string | null;
  h1Count: number | null;
  firstH1: string | null;
  imgCount: number | null;
  imgMissingAlt: number | null;
  internalLinks: number | null;
  externalLinks: number | null;
  wordCount: number | null;
  hasStructuredData: boolean | null;
  structuredDataTypes: string[] | null;
  robots: string | null;
  lang: string | null;
  charset: string | null;
  viewport: string | null;
  themeColor: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  ogType: string | null;
  ogSiteName: string | null;
  ogUrl: string | null;
  twitterCard: string | null;
  twitterTitle: string | null;
  twitterDescription: string | null;
  twitterImage: string | null;
  twitterSite: string | null;
  views: number;
  lastSeenAt: number;
}

export async function getSeoPages(appId: string, from?: number, to?: number, limit = 100): Promise<SeoPageRow[]> {
  const conditions: string[] = [`e."appId" = $1`, `e.type = 'pageview'`, `e.context->'page'->'seo' IS NOT NULL`];
  const params: unknown[] = [appId];
  addEventVisibilityFilter(conditions, params, 'e');
  if (from) { conditions.push(`e.timestamp >= $${params.length + 1}`); params.push(from); }
  if (to) { conditions.push(`e.timestamp <= $${params.length + 1}`); params.push(to); }

  const res = await pool.query(
    `SELECT DISTINCT ON (e.context->'page'->>'path')
       e.context->'page'->>'path' AS path,
       e.context->'page'->>'title' AS title,
       e.context->'page'->'seo'->>'description' AS description,
       e.context->'page'->'seo'->>'canonical' AS canonical,
       (e.context->'page'->'seo'->>'h1Count')::int AS "h1Count",
       e.context->'page'->'seo'->>'firstH1' AS "firstH1",
       (e.context->'page'->'seo'->>'imgCount')::int AS "imgCount",
       (e.context->'page'->'seo'->>'imgMissingAlt')::int AS "imgMissingAlt",
       (e.context->'page'->'seo'->>'internalLinks')::int AS "internalLinks",
       (e.context->'page'->'seo'->>'externalLinks')::int AS "externalLinks",
       (e.context->'page'->'seo'->>'wordCount')::int AS "wordCount",
       (e.context->'page'->'seo'->>'hasStructuredData')::boolean AS "hasStructuredData",
       e.context->'page'->'seo'->'structuredDataTypes' AS "structuredDataTypes",
       e.context->'page'->'seo'->>'robots' AS "robots",
       e.context->'page'->'seo'->>'lang' AS "lang",
       e.context->'page'->'seo'->>'charset' AS "charset",
       e.context->'page'->'seo'->>'viewport' AS "viewport",
       e.context->'page'->'seo'->>'themeColor' AS "themeColor",
       e.context->'page'->'seo'->'og'->>'title' AS "ogTitle",
       e.context->'page'->'seo'->'og'->>'description' AS "ogDescription",
       e.context->'page'->'seo'->'og'->>'image' AS "ogImage",
       e.context->'page'->'seo'->'og'->>'type' AS "ogType",
       e.context->'page'->'seo'->'og'->>'siteName' AS "ogSiteName",
       e.context->'page'->'seo'->'og'->>'url' AS "ogUrl",
       e.context->'page'->'seo'->'twitter'->>'card' AS "twitterCard",
       e.context->'page'->'seo'->'twitter'->>'title' AS "twitterTitle",
       e.context->'page'->'seo'->'twitter'->>'description' AS "twitterDescription",
       e.context->'page'->'seo'->'twitter'->>'image' AS "twitterImage",
       e.context->'page'->'seo'->'twitter'->>'site' AS "twitterSite",
       e.timestamp AS "lastSeenAt"
     FROM analytics_events e
     WHERE ${conditions.join(' AND ')}
     ORDER BY e.context->'page'->>'path', e.timestamp DESC
     LIMIT ${limit}`,
    params,
  );

  // Per-path view counts in a separate query
  const countsRes = await pool.query(
    `SELECT e.context->'page'->>'path' AS path, COUNT(*)::int AS views
     FROM analytics_events e
     WHERE ${conditions.join(' AND ')}
     GROUP BY e.context->'page'->>'path'`,
    params,
  );
  const counts = new Map<string, number>(countsRes.rows.map((r) => [r.path as string, Number(r.views)]));

  return res.rows.map((row) => ({
    path: row.path,
    title: row.title,
    description: row.description,
    canonical: row.canonical,
    h1Count: row.h1Count,
    firstH1: row.firstH1,
    imgCount: row.imgCount,
    imgMissingAlt: row.imgMissingAlt,
    internalLinks: row.internalLinks,
    externalLinks: row.externalLinks,
    wordCount: row.wordCount,
    hasStructuredData: row.hasStructuredData,
    structuredDataTypes: Array.isArray(row.structuredDataTypes) ? (row.structuredDataTypes as string[]) : null,
    robots: row.robots,
    lang: row.lang,
    charset: row.charset,
    viewport: row.viewport,
    themeColor: row.themeColor,
    ogTitle: row.ogTitle,
    ogDescription: row.ogDescription,
    ogImage: row.ogImage,
    ogType: row.ogType,
    ogSiteName: row.ogSiteName,
    ogUrl: row.ogUrl,
    twitterCard: row.twitterCard,
    twitterTitle: row.twitterTitle,
    twitterDescription: row.twitterDescription,
    twitterImage: row.twitterImage,
    twitterSite: row.twitterSite,
    views: counts.get(row.path) ?? 0,
    lastSeenAt: Number(row.lastSeenAt),
  }));
}

// ─── getSessions ─────────────────────────────────────────────────────────────

export async function getSessions(appId: string | null, from?: number, to?: number, limit = 50, offset = 0) {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (appId) { conditions.push(`s."appId" = $${params.length + 1}`); params.push(appId); }
  else { conditions.push(`s."appId" = ANY($${params.length + 1}::text[])`); params.push(APPS.map((app) => app.id)); }
  addSessionVisibilityFilter(conditions, params, 's');
  if (from) { conditions.push(`s."startedAt" >= $${params.length + 1}`); params.push(from); }
  if (to) { conditions.push(`s."startedAt" <= $${params.length + 1}`); params.push(to); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const dataRes = await pool.query(
    `SELECT s.*,
            u.email    AS "userEmail",
            u.name     AS "userName",
            u."userId" AS "appUserId",
            (SELECT e.context->'page'->>'title'
               FROM analytics_events e
              WHERE e."sessionId" = s.id AND e.type = 'pageview'
              ORDER BY e.timestamp ASC
              LIMIT 1) AS "entryPageTitle"
     FROM analytics_sessions s
     LEFT JOIN analytics_users u ON u.id = s."analyticsUserId"
     ${where} ORDER BY s."startedAt" DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset],
  );
  return { sessions: dataRes.rows, total: dataRes.rows.length };
}

// ─── getTrafficSources ────────────────────────────────────────────────────────

export interface TrafficChannelRow {
  channel: string;
  sessions: number;
  visitors: number;
  pageViews: number;
  share: number;
}

export interface TrafficSourceRow {
  source: string;
  channel: string;
  kind: 'campaign' | 'referrer' | 'direct';
  medium: string | null;
  campaign: string | null;
  term: string | null;
  content: string | null;
  referrerHost: string | null;
  isSelfReferral: boolean;
  sessions: number;
  visitors: number;
  pageViews: number;
  bounceRate: number;
  avgDuration: number;
  share: number;
  firstSeenAt: number | null;
  lastSeenAt: number | null;
}

export interface TrafficReferrerRow {
  referrer: string;
  rawReferrer: string | null;
  sessions: number;
  visitors: number;
  pageViews: number;
  bounceRate: number;
  share: number;
}

export interface TrafficCampaignRow {
  source: string;
  medium: string | null;
  campaign: string | null;
  sessions: number;
  visitors: number;
  pageViews: number;
  bounceRate: number;
  share: number;
}

export interface TrafficSourcesReport {
  totalSessions: number;
  totalVisitors: number;
  totalPageViews: number;
  directSessions: number;
  campaignSessions: number;
  externalReferrerSessions: number;
  topChannel: string | null;
  channels: TrafficChannelRow[];
  sources: TrafficSourceRow[];
  referrers: TrafficReferrerRow[];
  campaigns: TrafficCampaignRow[];
}

type RawAcquisitionRow = {
  source?: string | null;
  sourceKey?: string | null;
  sourceLabel?: string | null;
  sourceKind?: 'campaign' | 'referrer' | 'direct' | null;
  medium?: string | null;
  campaign?: string | null;
  term?: string | null;
  content?: string | null;
  referrerHost?: string | null;
  rawReferrer?: string | null;
  isSelfReferral?: boolean | null;
  sessions?: string | number | null;
  visitors?: string | number | null;
  pageViews?: string | number | null;
  bounces?: string | number | null;
  avgDuration?: string | number | null;
  firstSeenAt?: string | number | null;
  lastSeenAt?: string | number | null;
};

const SEARCH_SOURCE_TOKENS = ['google', 'bing', 'duckduckgo', 'yahoo', 'baidu', 'yandex', 'ecosia', 'brave'];
const SOCIAL_SOURCE_TOKENS = ['facebook', 'instagram', 'linkedin', 'twitter', 'x.com', 't.co', 'threads', 'reddit', 'pinterest', 'youtube', 'tiktok', 'snapchat'];
const AI_SOURCE_TOKENS = ['chatgpt', 'openai', 'perplexity', 'claude', 'anthropic', 'gemini', 'copilot'];
const EMAIL_SOURCE_TOKENS = ['mailchimp', 'sendgrid', 'convertkit', 'substack', 'beehiiv', 'customer.io', 'klaviyo'];
const PAID_MEDIUM_TOKENS = ['cpc', 'ppc', 'paid', 'paid_search', 'paid-social', 'display', 'ads', 'ad'];

function toNumber(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function textIncludesAny(value: string, tokens: string[]): boolean {
  return tokens.some((token) => value.includes(token));
}

function classifyTrafficChannel(row: RawAcquisitionRow): string {
  const source = `${row.sourceKey ?? ''} ${row.sourceLabel ?? ''} ${row.referrerHost ?? ''}`.toLowerCase();
  const medium = (row.medium ?? '').toLowerCase();

  if ((row.sourceKey ?? '').toLowerCase() === 'direct') return 'Direct';
  if (medium.includes('email') || textIncludesAny(source, EMAIL_SOURCE_TOKENS)) return 'Email';
  if (PAID_MEDIUM_TOKENS.some((token) => medium.includes(token))) return 'Paid';
  if (medium.includes('social') || textIncludesAny(source, SOCIAL_SOURCE_TOKENS)) return 'Social';
  if (textIncludesAny(source, AI_SOURCE_TOKENS)) return 'AI Assistants';
  if (medium.includes('organic') || textIncludesAny(source, SEARCH_SOURCE_TOKENS)) return 'Organic Search';
  if (row.sourceKind === 'campaign') return 'Campaign';
  if (row.isSelfReferral) return 'Internal';
  if (row.sourceKind === 'referrer') return 'Referral';
  return 'Other';
}

function buildTrafficSourceScope(appId: string | null, from?: number, to?: number) {
  const conditions: string[] = [];
  const params: unknown[] = [];
  const selectedApps = appId ? APPS.filter((app) => app.id === appId) : APPS;
  const appIds = selectedApps.length > 0 ? selectedApps.map((app) => app.id) : [appId].filter((id): id is string => Boolean(id));
  const internalDomains = Array.from(new Set(
    selectedApps
      .flatMap((app) => app.domains)
      .map(normalizeAcquisitionHost)
      .filter((host): host is string => Boolean(host)),
  ));

  conditions.push(`s."appId" = ANY($${params.length + 1}::text[])`);
  params.push(appIds);
  addSessionVisibilityFilter(conditions, params, 's');
  if (from) { conditions.push(`s."startedAt" >= $${params.length + 1}`); params.push(from); }
  if (to) { conditions.push(`s."startedAt" <= $${params.length + 1}`); params.push(to); }

  const domainParam = `$${params.length + 1}`;
  params.push(internalDomains);

  const cte = `
    WITH scoped_sessions AS (
      SELECT s.id, s."appId", s."anonymousId", s."analyticsUserId", s."pageViews", s.duration,
             s."startedAt", s."entryReferrer"
      FROM analytics_sessions s
      WHERE ${conditions.join(' AND ')}
    ),
    session_sources AS (
      SELECT
        s.id,
        s."appId",
        s."anonymousId",
        s."analyticsUserId",
        COALESCE(s."pageViews", 0) AS "pageViews",
        COALESCE(s.duration, 0) AS duration,
        s."startedAt",
        NULLIF(TRIM(first_touch.campaign_source), '') AS campaign_source,
        NULLIF(TRIM(first_touch.campaign_medium), '') AS campaign_medium,
        NULLIF(TRIM(first_touch.campaign_name), '') AS campaign_name,
        NULLIF(TRIM(first_touch.campaign_term), '') AS campaign_term,
        NULLIF(TRIM(first_touch.campaign_content), '') AS campaign_content,
        COALESCE(NULLIF(TRIM(first_touch.referrer), ''), NULLIF(TRIM(s."entryReferrer"), ''), '') AS raw_referrer
      FROM scoped_sessions s
      LEFT JOIN LATERAL (
        SELECT
          e.context->'campaign'->>'source' AS campaign_source,
          e.context->'campaign'->>'medium' AS campaign_medium,
          e.context->'campaign'->>'campaign' AS campaign_name,
          e.context->'campaign'->>'term' AS campaign_term,
          e.context->'campaign'->>'content' AS campaign_content,
          e.context->'page'->>'referrer' AS referrer
        FROM analytics_events e
        WHERE e."sessionId" = s.id
        ORDER BY CASE WHEN e.type = 'pageview' THEN 0 ELSE 1 END, e.timestamp ASC
        LIMIT 1
      ) first_touch ON TRUE
    ),
    normalized_sources AS (
      SELECT
        ss.*,
        CASE
          WHEN ss.raw_referrer ~* '^https?://' THEN
            NULLIF(regexp_replace(regexp_replace(lower(split_part(regexp_replace(ss.raw_referrer, '^https?://', '', 'i'), '/', 1)), '^www\\.', ''), ':\\d+$', ''), '')
          ELSE NULLIF(regexp_replace(lower(ss.raw_referrer), '^www\\.', ''), '')
        END AS referrer_host
      FROM session_sources ss
    ),
    resolved_sources AS (
      SELECT
        ns.*,
        COALESCE(ns.referrer_host = ANY(${domainParam}::text[]), FALSE) AS "isSelfReferral",
        CASE
          WHEN ns.campaign_source IS NOT NULL THEN lower(ns.campaign_source)
          WHEN ns.referrer_host IS NOT NULL THEN ns.referrer_host
          ELSE 'direct'
        END AS "sourceKey",
        CASE
          WHEN ns.campaign_source IS NOT NULL THEN ns.campaign_source
          WHEN ns.referrer_host IS NOT NULL THEN ns.referrer_host
          ELSE 'Direct'
        END AS "sourceLabel",
        CASE
          WHEN ns.campaign_source IS NOT NULL THEN 'campaign'
          WHEN ns.referrer_host IS NOT NULL THEN 'referrer'
          ELSE 'direct'
        END AS "sourceKind"
      FROM normalized_sources ns
    )
  `;

  return { cte, params };
}

function mapSourceRow(row: RawAcquisitionRow, totalSessions: number): TrafficSourceRow {
  const sessions = toNumber(row.sessions);
  const bounces = toNumber(row.bounces);
  return {
    source: row.sourceLabel || row.sourceKey || 'Direct',
    channel: classifyTrafficChannel(row),
    kind: row.sourceKind ?? 'direct',
    medium: row.medium ?? null,
    campaign: row.campaign ?? null,
    term: row.term ?? null,
    content: row.content ?? null,
    referrerHost: row.referrerHost ?? null,
    isSelfReferral: Boolean(row.isSelfReferral),
    sessions,
    visitors: toNumber(row.visitors),
    pageViews: toNumber(row.pageViews),
    bounceRate: sessions > 0 ? bounces / sessions : 0,
    avgDuration: Math.round(toNumber(row.avgDuration)),
    share: totalSessions > 0 ? sessions / totalSessions : 0,
    firstSeenAt: row.firstSeenAt == null ? null : toNumber(row.firstSeenAt),
    lastSeenAt: row.lastSeenAt == null ? null : toNumber(row.lastSeenAt),
  };
}

export async function getTrafficSources(appId: string | null, from?: number, to?: number): Promise<TrafficSourcesReport> {
  const { cte, params } = buildTrafficSourceScope(appId, from, to);

  const [totalsRes, sourcesRes, referrersRes, campaignsRes] = await Promise.all([
    pool.query(
      `${cte}
       SELECT COUNT(*) AS sessions,
              COUNT(DISTINCT COALESCE("analyticsUserId", "anonymousId")) AS visitors,
              COALESCE(SUM("pageViews"), 0) AS "pageViews"
       FROM resolved_sources`,
      params,
    ),
    pool.query(
      `${cte}
       SELECT
         "sourceKey",
         "sourceLabel",
         "sourceKind",
         campaign_medium AS medium,
         campaign_name AS campaign,
         campaign_term AS term,
         campaign_content AS content,
         referrer_host AS "referrerHost",
         "isSelfReferral",
         COUNT(*) AS sessions,
         COUNT(DISTINCT COALESCE("analyticsUserId", "anonymousId")) AS visitors,
         COALESCE(SUM("pageViews"), 0) AS "pageViews",
         COUNT(*) FILTER (WHERE "pageViews" <= 1) AS bounces,
         COALESCE(AVG(duration), 0) AS "avgDuration",
         MIN("startedAt") AS "firstSeenAt",
         MAX("startedAt") AS "lastSeenAt"
       FROM resolved_sources
       GROUP BY "sourceKey", "sourceLabel", "sourceKind", campaign_medium, campaign_name,
                campaign_term, campaign_content, referrer_host, "isSelfReferral"
       ORDER BY sessions DESC, visitors DESC
       LIMIT 50`,
      params,
    ),
    pool.query(
      `${cte}
       SELECT
          referrer_host AS "referrerHost",
          MIN(NULLIF(raw_referrer, '')) AS "rawReferrer",
          COUNT(*) AS sessions,
          COUNT(DISTINCT COALESCE("analyticsUserId", "anonymousId")) AS visitors,
          COALESCE(SUM("pageViews"), 0) AS "pageViews",
         COUNT(*) FILTER (WHERE "pageViews" <= 1) AS bounces
       FROM resolved_sources
       WHERE referrer_host IS NOT NULL AND referrer_host != '' AND NOT "isSelfReferral"
       GROUP BY referrer_host
       ORDER BY sessions DESC, visitors DESC
       LIMIT 25`,
      params,
    ),
    pool.query(
      `${cte}
       SELECT
         campaign_source AS source,
         campaign_medium AS medium,
         campaign_name AS campaign,
         COUNT(*) AS sessions,
         COUNT(DISTINCT COALESCE("analyticsUserId", "anonymousId")) AS visitors,
         COALESCE(SUM("pageViews"), 0) AS "pageViews",
         COUNT(*) FILTER (WHERE "pageViews" <= 1) AS bounces
       FROM resolved_sources
       WHERE campaign_source IS NOT NULL
       GROUP BY campaign_source, campaign_medium, campaign_name
       ORDER BY sessions DESC, visitors DESC
       LIMIT 25`,
      params,
    ),
  ]);

  const totalSessions = toNumber(totalsRes.rows[0]?.sessions);
  const totalVisitors = toNumber(totalsRes.rows[0]?.visitors);
  const totalPageViews = toNumber(totalsRes.rows[0]?.pageViews);
  const sources = sourcesRes.rows.map((row: RawAcquisitionRow) => mapSourceRow(row, totalSessions));
  const channelsMap = new Map<string, TrafficChannelRow>();

  for (const source of sources) {
    const existing = channelsMap.get(source.channel) ?? {
      channel: source.channel,
      sessions: 0,
      visitors: 0,
      pageViews: 0,
      share: 0,
    };
    existing.sessions += source.sessions;
    existing.visitors += source.visitors;
    existing.pageViews += source.pageViews;
    channelsMap.set(source.channel, existing);
  }

  const channels = [...channelsMap.values()]
    .map((channel) => ({ ...channel, share: totalSessions > 0 ? channel.sessions / totalSessions : 0 }))
    .sort((a, b) => b.sessions - a.sessions);

  const referrers = referrersRes.rows.map((row: RawAcquisitionRow): TrafficReferrerRow => {
    const sessions = toNumber(row.sessions);
    return {
      referrer: row.referrerHost ?? 'Unknown',
      rawReferrer: row.rawReferrer ?? null,
      sessions,
      visitors: toNumber(row.visitors),
      pageViews: toNumber(row.pageViews),
      bounceRate: sessions > 0 ? toNumber(row.bounces) / sessions : 0,
      share: totalSessions > 0 ? sessions / totalSessions : 0,
    };
  });

  const campaigns = campaignsRes.rows.map((row: RawAcquisitionRow): TrafficCampaignRow => {
    const sessions = toNumber(row.sessions);
    return {
      source: row.source ?? row.sourceLabel ?? row.sourceKey ?? 'Unknown',
      medium: row.medium ?? null,
      campaign: row.campaign ?? null,
      sessions,
      visitors: toNumber(row.visitors),
      pageViews: toNumber(row.pageViews),
      bounceRate: sessions > 0 ? toNumber(row.bounces) / sessions : 0,
      share: totalSessions > 0 ? sessions / totalSessions : 0,
    };
  });

  return {
    totalSessions,
    totalVisitors,
    totalPageViews,
    directSessions: sources.filter((source) => source.kind === 'direct').reduce((sum, source) => sum + source.sessions, 0),
    campaignSessions: sources.filter((source) => source.kind === 'campaign').reduce((sum, source) => sum + source.sessions, 0),
    externalReferrerSessions: sources
      .filter((source) => source.kind === 'referrer' && !source.isSelfReferral)
      .reduce((sum, source) => sum + source.sessions, 0),
    topChannel: channels[0]?.channel ?? null,
    channels,
    sources,
    referrers,
    campaigns,
  };
}

// ─── getWebVitals ─────────────────────────────────────────────────────────────

export interface WebVitalSample {
  metric: string;
  value: number;
  rating: string;
  timestamp: number;
  path: string | null;
  title: string | null;
  deviceType: string | null;
}

export async function getWebVitals(appId: string, from?: number, to?: number) {
  const conditions = [`e."appId" = $1`, `e.type = 'web_vital'`];
  const params: unknown[] = [appId];
  addEventVisibilityFilter(conditions, params, 'e');
  if (from) { conditions.push(`e.timestamp >= $${params.length + 1}`); params.push(from); }
  if (to) { conditions.push(`e.timestamp <= $${params.length + 1}`); params.push(to); }

  const res = await pool.query(
    `SELECT
       COALESCE(e.properties->>'metric', e.name) as metric,
       (e.properties->>'value')::float as value,
       e.properties->>'rating' as rating,
       e.timestamp,
       e.context->'page'->>'path' as path,
       e.context->'page'->>'title' as title,
       e.context->'device'->>'deviceType' as "deviceType"
     FROM analytics_events e
     WHERE ${conditions.join(' AND ')}
     ORDER BY e.timestamp DESC
     LIMIT 2000`,
    params,
  );

  const samples: WebVitalSample[] = res.rows.map((r) => ({
    metric: r.metric as string,
    value: parseFloat(r.value) || 0,
    rating: r.rating as string,
    timestamp: Number(r.timestamp),
    path: r.path ?? null,
    title: r.title ?? null,
    deviceType: r.deviceType ?? null,
  }));

  // Aggregate p75 per metric
  const byMetric: Record<string, number[]> = {};
  for (const s of samples) {
    if (!s.metric) continue;
    if (!byMetric[s.metric]) byMetric[s.metric] = [];
    byMetric[s.metric].push(s.value);
  }

  const metrics = ['LCP', 'FID', 'CLS', 'FCP', 'TTFB', 'INP'].map((metric) => {
    const values = (byMetric[metric] ?? []).sort((a, b) => a - b);
    const p75 = values.length ? values[Math.floor(values.length * 0.75)] : null;
    const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
    return { metric, p75, avg, count: values.length };
  });

  return { metrics, samples, total: samples.length };
}

// ─── getAggregateSummary ──────────────────────────────────────────────────────

export async function getAggregateSummary(appIds: string[], from?: number, to?: number) {
  const merged = {
    totalPageViews: 0,
    uniqueVisitors: 0,
    totalSessions: 0,
    averageSessionDuration: 0,
    bounceRate: 0,
    topPages: [] as ReturnType<typeof getSummary> extends Promise<infer T> ? (T extends { topPages: infer P } ? P : never) : never,
    topReferrers: [] as { referrer: string; visits: number }[],
    topCountries: [] as { country: string; count: number; percentage: number }[],
    devices: [] as { device_type: string; count: number }[],
    deviceBreakdown: { mobile: 0, tablet: 0, desktop: 0 } as Record<string, number>,
    osBreakdown: {} as Record<string, number>,
    browserBreakdown: {} as Record<string, number>,
    topExitPages: [] as { path: string; exits: number }[],
    perApp: [] as { appId: string; totalPageViews: number; uniqueVisitors: number; totalSessions: number }[],
  };

  if (appIds.length === 0) return merged;

  const eventParams: (string[] | string | number)[] = [appIds, INTERNAL_DASHBOARD_PATH_REGEX];
  let eventTimeFilter = '';
  if (from !== undefined && to !== undefined) {
    eventParams.push(from, to);
    eventTimeFilter = `AND e.timestamp BETWEEN $${eventParams.length - 1} AND $${eventParams.length}`;
  } else if (from !== undefined) {
    eventParams.push(from);
    eventTimeFilter = `AND e.timestamp >= $${eventParams.length}`;
  } else if (to !== undefined) {
    eventParams.push(to);
    eventTimeFilter = `AND e.timestamp <= $${eventParams.length}`;
  }

  const sessionParams: (string[] | string | number)[] = [appIds, INTERNAL_DASHBOARD_PATH_REGEX];
  let sessionTimeFilter = '';
  if (from !== undefined && to !== undefined) {
    sessionParams.push(from, to);
    sessionTimeFilter = `AND s."startedAt" BETWEEN $${sessionParams.length - 1} AND $${sessionParams.length}`;
  } else if (from !== undefined) {
    sessionParams.push(from);
    sessionTimeFilter = `AND s."startedAt" >= $${sessionParams.length}`;
  } else if (to !== undefined) {
    sessionParams.push(to);
    sessionTimeFilter = `AND s."startedAt" <= $${sessionParams.length}`;
  }

  const eventBaseWhere = `e."appId" = ANY($1::text[]) AND ${excludeInternalSignalSplashEventSql('e', '$2')} ${eventTimeFilter}`;
  const sessionBaseWhere = `s."appId" = ANY($1::text[]) AND ${excludeInternalSignalSplashSessionSql('s', '$2')} ${sessionTimeFilter}`;

  const [
    eventCountsRes,
    sessionCountsRes,
    topPagesRes,
    referrersRes,
    devicesRes,
    browsersRes,
    countriesRes,
    osRes,
    exitPagesRes,
  ] = await Promise.all([
    pool.query(
      `SELECT e."appId", COUNT(*) as total_pv, COUNT(DISTINCT e."anonymousId") as unique_visitors
       FROM analytics_events e
       WHERE ${eventBaseWhere} AND e.type = 'pageview'
       GROUP BY e."appId"`,
      eventParams,
    ),
    pool.query(
      `SELECT s."appId", COUNT(*) as total_sessions, AVG(duration) as avg_duration,
              COUNT(CASE WHEN s."pageViews" = 1 THEN 1 END)::float / NULLIF(COUNT(*), 0) as bounce_rate
       FROM analytics_sessions s
       WHERE ${sessionBaseWhere}
       GROUP BY s."appId"`,
      sessionParams,
    ),
    pool.query(
      `SELECT e.context->'page'->>'path' as path, e.context->'page'->>'title' as title,
              e.context->'page'->>'host' as host,
              COUNT(*) as views, COUNT(DISTINCT e."anonymousId") as unique_views
       FROM analytics_events e
       WHERE ${eventBaseWhere} AND e.type = 'pageview'
       GROUP BY path, title, host
       ORDER BY views DESC
       LIMIT 10`,
      eventParams,
    ),
    pool.query(
      `SELECT e.context->'page'->>'referrer' as referrer, COUNT(*) as visits
       FROM analytics_events e
       WHERE ${eventBaseWhere} AND e.type = 'pageview'
         AND e.context->'page'->>'referrer' != ''
       GROUP BY referrer
       ORDER BY visits DESC
       LIMIT 50`,
      eventParams,
    ),
    pool.query(
      `SELECT s."deviceType", COUNT(*) as count
       FROM analytics_sessions s
       WHERE ${sessionBaseWhere}
       GROUP BY s."deviceType"`,
      sessionParams,
    ),
    pool.query(
      `SELECT browser, COUNT(*) as count
       FROM analytics_sessions s
       WHERE ${sessionBaseWhere}
       GROUP BY browser
       ORDER BY count DESC`,
      sessionParams,
    ),
    pool.query(
      `SELECT country, COUNT(*) as count
       FROM analytics_sessions s
       WHERE ${sessionBaseWhere} AND country IS NOT NULL
       GROUP BY country
       ORDER BY count DESC
       LIMIT 10`,
      sessionParams,
    ),
    pool.query(
      `SELECT os, COUNT(*) as count
       FROM analytics_sessions s
       WHERE ${sessionBaseWhere} AND os IS NOT NULL
       GROUP BY os
       ORDER BY count DESC`,
      sessionParams,
    ),
    pool.query(
      `SELECT s."exitPage" as path, COUNT(*) as exits
       FROM analytics_sessions s
       WHERE ${sessionBaseWhere} AND s."exitPage" IS NOT NULL
       GROUP BY s."exitPage"
       ORDER BY exits DESC
       LIMIT 10`,
      sessionParams,
    ),
  ]);

  const perApp = new Map(appIds.map((appId) => [
    appId,
    { appId, totalPageViews: 0, uniqueVisitors: 0, totalSessions: 0 },
  ]));

  for (const row of eventCountsRes.rows) {
    const entry = perApp.get(row.appId);
    if (!entry) continue;
    entry.totalPageViews = parseInt(row.total_pv, 10);
    entry.uniqueVisitors = parseInt(row.unique_visitors, 10);
  }

  let durationSum = 0;
  let validDurationResults = 0;
  let bounceSum = 0;
  for (const row of sessionCountsRes.rows) {
    const entry = perApp.get(row.appId);
    if (!entry) continue;
    entry.totalSessions = parseInt(row.total_sessions, 10);
    const avgDuration = Math.round(parseFloat(row.avg_duration ?? '0'));
    if (avgDuration) {
      durationSum += avgDuration;
      validDurationResults += 1;
    }
    bounceSum += parseFloat(row.bounce_rate ?? '0');
  }

  merged.perApp = appIds.map((appId) => perApp.get(appId)!).filter(Boolean);
  merged.totalPageViews = merged.perApp.reduce((sum, app) => sum + app.totalPageViews, 0);
  merged.uniqueVisitors = merged.perApp.reduce((sum, app) => sum + app.uniqueVisitors, 0);
  merged.totalSessions = merged.perApp.reduce((sum, app) => sum + app.totalSessions, 0);
  merged.averageSessionDuration = validDurationResults ? Math.round(durationSum / validDurationResults) : 0;
  merged.bounceRate = appIds.length ? bounceSum / appIds.length : 0;
  merged.topPages = topPagesRes.rows.map((row) => ({
    path: row.path,
    title: row.title,
    host: row.host ?? null,
    views: parseInt(row.views, 10),
    uniqueViews: parseInt(row.unique_views, 10),
  })) as typeof merged.topPages;
  merged.topReferrers = referrersRes.rows.map((row) => ({
    referrer: row.referrer || 'Direct',
    visits: parseInt(row.visits, 10),
  }));
  merged.topCountries = countriesRes.rows.map((row) => {
    const count = parseInt(row.count, 10);
    return {
      country: row.country,
      count,
      percentage: merged.totalSessions ? Math.round((count / merged.totalSessions) * 100) : 0,
    };
  });

  for (const row of devicesRes.rows) {
    const deviceType = (row.deviceType ?? 'desktop').toLowerCase();
    const count = parseInt(row.count, 10);
    merged.deviceBreakdown[deviceType] = count;
    merged.devices.push({ device_type: deviceType, count });
  }
  merged.browserBreakdown = Object.fromEntries(
    browsersRes.rows.map((row) => [row.browser?.toLowerCase() ?? 'other', parseInt(row.count, 10)]),
  );
  merged.osBreakdown = Object.fromEntries(
    osRes.rows.map((row) => [row.os?.toLowerCase() ?? 'other', parseInt(row.count, 10)]),
  );
  merged.topExitPages = exitPagesRes.rows.map((row) => ({
    path: row.path as string,
    exits: parseInt(row.exits, 10),
  }));

  return merged;
}

// ─── getAggregateDaily ────────────────────────────────────────────────────────

export async function getAggregateDaily(appIds: string[], from: number, to: number, tz = 'UTC') {
  if (appIds.length === 0) return [];

  const safeZone = /^[A-Za-z_/+-]+$/.test(tz) ? tz : 'UTC';
  const rangeMs = to - from;
  const useHourly = rangeMs <= 48 * 60 * 60 * 1000;
  const useMinute = rangeMs <= 2 * 60 * 60 * 1000;
  const bucketUnit = useMinute ? 'minute' : useHourly ? 'hour' : 'day';

  const res = await pool.query(
    `SELECT
       e."appId",
       date_trunc('${bucketUnit}', to_timestamp(e.timestamp / 1000) AT TIME ZONE $5) as bucket,
       COUNT(*) as views
     FROM analytics_events e
     WHERE e."appId" = ANY($1::text[]) AND e.type = 'pageview' AND e.timestamp BETWEEN $2 AND $3
       AND ${excludeInternalSignalSplashEventSql('e', '$4')}
     GROUP BY e."appId", bucket
     ORDER BY bucket`,
    [appIds, from, to, INTERNAL_DASHBOARD_PATH_REGEX, safeZone],
  );

  if (bucketUnit === 'day') {
    const byDay = new Map<string, Record<string, number>>();
    for (const row of res.rows) {
      const date = new Date(row.bucket);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      const point = byDay.get(key) ?? {};
      point[row.appId] = parseInt(row.views, 10);
      byDay.set(key, point);
    }

    const nowInTz = new Date(new Date().toLocaleString('en-US', { timeZone: safeZone }));
    const todayKey = `${nowInTz.getFullYear()}-${String(nowInTz.getMonth() + 1).padStart(2, '0')}-${String(nowInTz.getDate()).padStart(2, '0')}`;
    const todayMs = new Date(todayKey + 'T00:00:00').getTime();
    const start = new Date(from);
    start.setUTCHours(0, 0, 0, 0);
    const endMs = Math.min(to, todayMs);
    const msPerDay = 86400000;
    const totalDays = Math.min(Math.round((endMs - start.getTime()) / msPerDay) + 1, 90);

    const result = [];
    for (let index = 0; index < totalDays; index += 1) {
      const date = new Date(start.getTime() + index * msPerDay);
      const key = date.toISOString().split('T')[0];
      const values = byDay.get(key) ?? {};
      const point: Record<string, string | number> = { date: key, total: 0 };
      for (const appId of appIds) {
        const views = values[appId] ?? 0;
        point[appId] = views;
        point.total = (point.total as number) + views;
      }
      result.push(point);
    }
    return result;
  }

  const stepMs = bucketUnit === 'minute' ? 60_000 : 3600_000;
  const truncate = (ms: number) => Math.floor(ms / stepMs) * stepMs;
  const byBucket = new Map<string, Record<string, number>>();
  for (const row of res.rows) {
    const key = new Date(row.bucket).toISOString();
    const point = byBucket.get(key) ?? {};
    point[row.appId] = parseInt(row.views, 10);
    byBucket.set(key, point);
  }

  const result = [];
  const startMs = truncate(from);
  const endMs = truncate(Math.min(to, Date.now()));
  for (let time = startMs; time <= endMs; time += stepMs) {
    const key = new Date(time).toISOString();
    const values = byBucket.get(key) ?? {};
    const point: Record<string, string | number> = { date: key, total: 0 };
    for (const appId of appIds) {
      const views = values[appId] ?? 0;
      point[appId] = views;
      point.total = (point.total as number) + views;
    }
    result.push(point);
  }
  return result;
}

export async function getAggregateActivityHeatmap(appIds: string[], from: number, to: number, tz = 'UTC') {
  if (appIds.length === 0) return [];

  const safeZone = /^[A-Za-z_/+-]+$/.test(tz) ? tz : 'UTC';
  const res = await pool.query(
    `SELECT
       EXTRACT(DOW FROM to_timestamp(e.timestamp / 1000) AT TIME ZONE $5)::int as day,
       EXTRACT(HOUR FROM to_timestamp(e.timestamp / 1000) AT TIME ZONE $5)::int as hour,
       COUNT(*) as count
     FROM analytics_events e
     WHERE e."appId" = ANY($1::text[]) AND e.type = 'pageview' AND e.timestamp BETWEEN $2 AND $3
       AND ${excludeInternalSignalSplashEventSql('e', '$4')}
     GROUP BY day, hour
     ORDER BY day, hour`,
    [appIds, from, to, INTERNAL_DASHBOARD_PATH_REGEX, safeZone],
  );

  return res.rows.map((row) => ({
    day: Number(row.day),
    hour: Number(row.hour),
    count: parseInt(row.count, 10),
  })) as ActivityHeatmapPoint[];
}

// ─── getLastEventPerApp ───────────────────────────────────────────────────────

export async function getLastEventPerApp(appIds: string[]): Promise<Record<string, number | null>> {
  const out: Record<string, number | null> = Object.fromEntries(appIds.map((id) => [id, null]));
  if (appIds.length === 0) return out;
  const res = await pool.query(
    `SELECT s."appId", MAX(s."lastActivityAt")::bigint AS last
     FROM analytics_sessions s
     WHERE s."appId" = ANY($1::text[])
       AND ${excludeInternalSignalSplashSessionSql('s', '$2')}
     GROUP BY s."appId"`,
    [appIds, INTERNAL_DASHBOARD_PATH_REGEX],
  );
  for (const row of res.rows) {
    out[row.appId] = row.last != null ? Number(row.last) : null;
  }
  return out;
}
