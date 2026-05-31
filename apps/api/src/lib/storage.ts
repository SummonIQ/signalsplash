import { getPool } from './db.js';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AnalyticsEvent {
  id: string;
  appId: string;
  sessionId: string;
  anonymousId: string;
  userId?: string;
  name: string;
  type: string;
  properties?: Record<string, unknown>;
  timestamp: number;
  receivedAt?: number;
  context: {
    page: { url: string; path: string; title: string; referrer: string; search: string; hash: string; host: string };
    device: { screenWidth: number; screenHeight: number; viewportWidth: number; viewportHeight: number; devicePixelRatio: number; deviceType: 'mobile' | 'tablet' | 'desktop'; language: string; timezone: string; touchEnabled: boolean };
    campaign?: { source?: string; medium?: string; campaign?: string; term?: string; content?: string };
    location?: { country?: string; region?: string; city?: string };
    userAgent?: string;
    sdkVersion: string;
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getBrowser(ua?: string): string {
  if (!ua) return 'Unknown';
  if (ua.includes('Edg/')) return 'Edge';
  if (ua.includes('Chrome/') && !ua.includes('Chromium/')) return 'Chrome';
  if (ua.includes('Firefox/')) return 'Firefox';
  if (ua.includes('Safari/') && !ua.includes('Chrome/')) return 'Safari';
  if (ua.includes('OPR/') || ua.includes('Opera/')) return 'Opera';
  return 'Other';
}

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
): Promise<string> {
  const pool = getPool();
  const fingerprint = extractFingerprint(anonymousId);
  const browser = getBrowser(userAgent);

  // Try by fingerprint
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

    await pool.query(
      `UPDATE analytics_users SET
        "anonymousIds" = $1, "ipAddresses" = $2, "lastSeenAt" = $3,
        "userAgent" = COALESCE($4, "userAgent"), "deviceType" = COALESCE($5, "deviceType"),
        country = COALESCE($6, country), browser = COALESCE($7, browser),
        "userId" = COALESCE($8, "userId"), traits = COALESCE($9::jsonb, traits)
       WHERE id = $10`,
      [updatedAnonIds, updatedIps, timestamp, userAgent, deviceType, country, browser, userId, mergedTraits ? JSON.stringify(mergedTraits) : null, user.id],
    );
    return user.id as string;
  }

  // Try by IP + UA
  if (ipAddress && userAgent) {
    const byIp = await pool.query(
      `SELECT * FROM analytics_users WHERE "appId" = $1 AND $2 = ANY("ipAddresses") AND "userAgent" = $3 LIMIT 1`,
      [appId, ipAddress, userAgent],
    );
    if (byIp.rows.length > 0) {
      const user = byIp.rows[0];
      const anonIds: string[] = user.anonymousIds ?? [];
      const updatedAnonIds = anonIds.includes(anonymousId) ? anonIds : [...anonIds, anonymousId];
      await pool.query(
        `UPDATE analytics_users SET "anonymousIds" = $1, "lastSeenAt" = $2,
          "deviceType" = COALESCE($3, "deviceType"), country = COALESCE($4, country),
          browser = COALESCE($5, browser), "userId" = COALESCE($6, "userId")
         WHERE id = $7`,
        [updatedAnonIds, timestamp, deviceType, country, browser, userId, user.id],
      );
      return user.id as string;
    }
  }

  // Create new user
  const newId = generateId();
  await pool.query(
    `INSERT INTO analytics_users (id, "appId", "userId", fingerprint, "anonymousIds", "userAgent", "ipAddresses",
      "firstSeenAt", "lastSeenAt", "sessionCount", "totalPageViews", "deviceType", country, browser, traits)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0,0,$10,$11,$12,$13)`,
    [newId, appId, userId ?? null, fingerprint, [anonymousId], userAgent ?? null,
      ipAddress ? [ipAddress] : [], timestamp, timestamp, deviceType, country ?? null, browser,
      traits ? JSON.stringify(traits) : null],
  );
  return newId;
}

// ─── addEvents ────────────────────────────────────────────────────────────────

export async function addEvents(
  appId: string,
  events: AnalyticsEvent[],
  ipAddress?: string,
): Promise<void> {
  const pool = getPool();
  const now = Date.now();

  for (const event of events) {
    const ua = event.context?.userAgent;
    const deviceType = event.context?.device?.deviceType ?? 'desktop';
    const country = event.context?.location?.country;
    const traits = event.type === 'identify' ? (event.properties as Record<string, unknown>) : undefined;

    const analyticsUserId = await reconcileUser(
      appId, event.anonymousId, ua, ipAddress, deviceType, country, event.timestamp,
      event.userId, traits,
    );

    // Insert event
    await pool.query(
      `INSERT INTO analytics_events (id,"appId","sessionId","anonymousId","userId",name,type,properties,context,timestamp,"receivedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11)
       ON CONFLICT (id) DO NOTHING`,
      [event.id, appId, event.sessionId, event.anonymousId, event.userId ?? null,
        event.name, event.type,
        event.properties ? JSON.stringify(event.properties) : null,
        JSON.stringify(event.context), event.timestamp, now],
    );

    // Upsert session
    const existing = await pool.query(
      'SELECT * FROM analytics_sessions WHERE id = $1 LIMIT 1',
      [event.sessionId],
    );

    if (existing.rows.length > 0) {
      const sess = existing.rows[0];
      const newPv = event.type === 'pageview' ? sess.pageViews + 1 : sess.pageViews;
      await pool.query(
        `UPDATE analytics_sessions SET "lastActivityAt"=$1, "exitPage"=$2,
          duration=$3, "userId"=COALESCE($4,"userId"),
          "analyticsUserId"=COALESCE($5,"analyticsUserId"), "pageViews"=$6
         WHERE id=$7`,
        [event.timestamp, event.context.page.path,
          event.timestamp - Number(sess.startedAt),
          event.userId ?? null, analyticsUserId, newPv, event.sessionId],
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
          "deviceType",country,browser,"userAgent","ipAddress")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [event.sessionId, appId, event.anonymousId, event.userId ?? null, analyticsUserId,
          event.timestamp, event.timestamp, event.type === 'pageview' ? 1 : 0,
          event.context.page.path, event.context.page.referrer ?? '',
          deviceType, country ?? null, getBrowser(ua), ua ?? null, ipAddress ?? null],
      );
      await pool.query(
        `UPDATE analytics_users SET "sessionCount" = "sessionCount" + 1${event.type === 'pageview' ? ', "totalPageViews" = "totalPageViews" + 1' : ''} WHERE id = $1`,
        [analyticsUserId],
      );
    }
  }
}

// ─── getEvents ────────────────────────────────────────────────────────────────

export async function getEvents(opts: {
  appId?: string;
  from?: number;
  to?: number;
  type?: string;
  path?: string;
  limit?: number;
  offset?: number;
}): Promise<{ events: Record<string, unknown>[]; total: number }> {
  const pool = getPool();
  const { appId, from, to, type, path, limit = 100, offset = 0 } = opts;

  const conditions: string[] = [];
  const params: unknown[] = [];
  let i = 1;

  if (appId) { conditions.push(`"appId" = $${i++}`); params.push(appId); }
  if (from) { conditions.push(`timestamp >= $${i++}`); params.push(from); }
  if (to) { conditions.push(`timestamp <= $${i++}`); params.push(to); }
  if (type) { conditions.push(`type = $${i++}`); params.push(type); }
  if (path) { conditions.push(`context->'page'->>'path' = $${i++}`); params.push(path); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRes = await pool.query(`SELECT COUNT(*) FROM analytics_events ${where}`, params);
  const total = parseInt(countRes.rows[0].count, 10);

  const dataRes = await pool.query(
    `SELECT * FROM analytics_events ${where} ORDER BY timestamp DESC LIMIT $${i} OFFSET $${i + 1}`,
    [...params, limit, offset],
  );

  return { events: dataRes.rows, total };
}

// ─── getSummary ───────────────────────────────────────────────────────────────

export async function getSummary(opts: {
  appId: string;
  from?: number;
  to?: number;
}): Promise<Record<string, unknown>> {
  const pool = getPool();
  const { appId, from, to } = opts;

  const timeFilter = from && to
    ? `AND timestamp BETWEEN ${from} AND ${to}`
    : from ? `AND timestamp >= ${from}` : to ? `AND timestamp <= ${to}` : '';

  const sessionFilter = from && to
    ? `AND "startedAt" BETWEEN ${from} AND ${to}`
    : from ? `AND "startedAt" >= ${from}` : to ? `AND "startedAt" <= ${to}` : '';

  const [pvRes, sessRes, topPagesRes, referrersRes, devicesRes, browsersRes] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) as total_page_views,
              COUNT(DISTINCT "anonymousId") as unique_visitors
       FROM analytics_events WHERE "appId" = $1 AND type = 'pageview' ${timeFilter}`,
      [appId],
    ),
    pool.query(
      `SELECT COUNT(*) as total_sessions,
              AVG(duration) as avg_duration,
              COUNT(CASE WHEN "pageViews" = 1 THEN 1 END)::float / NULLIF(COUNT(*),0) as bounce_rate
       FROM analytics_sessions WHERE "appId" = $1 ${sessionFilter}`,
      [appId],
    ),
    pool.query(
      `SELECT context->'page'->>'path' as path, context->'page'->>'title' as title,
              COUNT(*) as views, COUNT(DISTINCT "anonymousId") as unique_views
       FROM analytics_events WHERE "appId" = $1 AND type = 'pageview' ${timeFilter}
       GROUP BY path, title ORDER BY views DESC LIMIT 10`,
      [appId],
    ),
    pool.query(
      `SELECT context->'page'->>'referrer' as referrer, COUNT(*) as visits
       FROM analytics_events WHERE "appId" = $1 AND type = 'pageview' ${timeFilter}
         AND context->'page'->>'referrer' != ''
       GROUP BY referrer ORDER BY visits DESC LIMIT 10`,
      [appId],
    ),
    pool.query(
      `SELECT "deviceType", COUNT(*) as count
       FROM analytics_sessions WHERE "appId" = $1 ${sessionFilter}
       GROUP BY "deviceType"`,
      [appId],
    ),
    pool.query(
      `SELECT browser, COUNT(*) as count
       FROM analytics_sessions WHERE "appId" = $1 ${sessionFilter}
       GROUP BY browser ORDER BY count DESC`,
      [appId],
    ),
  ]);

  const pv = pvRes.rows[0];
  const sess = sessRes.rows[0];

  const deviceBreakdown = { mobile: 0, tablet: 0, desktop: 0 };
  for (const row of devicesRes.rows) {
    const dt = row.deviceType as keyof typeof deviceBreakdown;
    if (dt in deviceBreakdown) deviceBreakdown[dt] = parseInt(row.count, 10);
  }

  return {
    totalPageViews: parseInt(pv.total_page_views, 10),
    uniqueVisitors: parseInt(pv.unique_visitors, 10),
    totalSessions: parseInt(sess.total_sessions, 10),
    averageSessionDuration: Math.round(parseFloat(sess.avg_duration ?? '0')),
    bounceRate: parseFloat(sess.bounce_rate ?? '0'),
    topPages: topPagesRes.rows.map((r) => ({
      path: r.path,
      title: r.title,
      views: parseInt(r.views, 10),
      uniqueViews: parseInt(r.unique_views, 10),
    })),
    topReferrers: referrersRes.rows.map((r) => ({
      referrer: r.referrer || 'Direct',
      visits: parseInt(r.visits, 10),
    })),
    deviceBreakdown,
    browserBreakdown: Object.fromEntries(
      browsersRes.rows.map((r) => [r.browser?.toLowerCase() ?? 'other', parseInt(r.count, 10)]),
    ),
  };
}

// ─── getSessions ──────────────────────────────────────────────────────────────

export async function getSessions(opts: {
  appId: string;
  from?: number;
  to?: number;
  limit?: number;
  offset?: number;
}): Promise<{ sessions: Record<string, unknown>[]; total: number }> {
  const pool = getPool();
  const { appId, from, to, limit = 50, offset = 0 } = opts;

  const conditions = [`"appId" = $1`];
  const params: unknown[] = [appId];
  let i = 2;

  if (from) { conditions.push(`"startedAt" >= $${i++}`); params.push(from); }
  if (to) { conditions.push(`"startedAt" <= $${i++}`); params.push(to); }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const countRes = await pool.query(`SELECT COUNT(*) FROM analytics_sessions ${where}`, params);
  const total = parseInt(countRes.rows[0].count, 10);

  const dataRes = await pool.query(
    `SELECT * FROM analytics_sessions ${where} ORDER BY "startedAt" DESC LIMIT $${i} OFFSET $${i + 1}`,
    [...params, limit, offset],
  );

  return { sessions: dataRes.rows, total };
}

// ─── getUsers ─────────────────────────────────────────────────────────────────

export async function getUsers(opts: {
  appId: string;
  from?: number;
  to?: number;
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<{ users: Record<string, unknown>[]; total: number }> {
  const pool = getPool();
  const { appId, from, to, search, limit = 50, offset = 0 } = opts;

  const conditions = [`"appId" = $1`];
  const params: unknown[] = [appId];
  let i = 2;

  if (from) { conditions.push(`"lastSeenAt" >= $${i++}`); params.push(from); }
  if (to) { conditions.push(`"lastSeenAt" <= $${i++}`); params.push(to); }
  if (search) {
    conditions.push(`(COALESCE(email, '') ILIKE $${i} OR COALESCE(name, '') ILIKE $${i} OR COALESCE("userId", '') ILIKE $${i})`);
    params.push(`%${search}%`);
    i += 1;
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const countRes = await pool.query(`SELECT COUNT(*) FROM analytics_users ${where}`, params);
  const total = parseInt(countRes.rows[0].count, 10);

  const dataRes = await pool.query(
    `SELECT * FROM analytics_users ${where} ORDER BY "lastSeenAt" DESC LIMIT $${i} OFFSET $${i + 1}`,
    [...params, limit, offset],
  );

  return { users: dataRes.rows, total };
}

export async function getUser(userId: string): Promise<Record<string, unknown> | null> {
  const pool = getPool();
  const result = await pool.query(
    `SELECT * FROM analytics_users WHERE id = $1 LIMIT 1`,
    [userId],
  );

  return result.rows[0] ?? null;
}

export async function updateUser(
  userId: string,
  data: { email?: string | null; name?: string | null; traits?: Record<string, unknown> | null },
): Promise<Record<string, unknown> | null> {
  const pool = getPool();

  try {
    const result = await pool.query(
      `UPDATE analytics_users
       SET email = $1, name = $2, traits = $3::jsonb
       WHERE id = $4
       RETURNING *`,
      [data.email ?? null, data.name ?? null, data.traits ? JSON.stringify(data.traits) : null, userId],
    );

    return result.rows[0] ?? null;
  } catch {
    return null;
  }
}

// ─── getActivityFeed ──────────────────────────────────────────────────────────

export async function getActivityFeed(opts: {
  appId: string;
  limit?: number;
  offset?: number;
}): Promise<{ events: Record<string, unknown>[]; activities: Record<string, unknown>[]; total: number }> {
  const pool = getPool();
  const { appId, limit = 50, offset = 0 } = opts;

  const countRes = await pool.query(
    `SELECT COUNT(*) FROM analytics_events WHERE "appId" = $1`,
    [appId],
  );
  const total = parseInt(countRes.rows[0].count, 10);

  const dataRes = await pool.query(
    `SELECT id, "appId", "sessionId", "anonymousId", "userId", name, type, properties, timestamp
     FROM analytics_events WHERE "appId" = $1
     ORDER BY timestamp DESC LIMIT $2 OFFSET $3`,
    [appId, limit, offset],
  );

  const activities = dataRes.rows.map((row) => ({
    id: row.id,
    type: row.type,
    name: row.name,
    timestamp: row.timestamp,
    path: row.properties?.path ?? row.path ?? '',
    title: row.properties?.title ?? row.title ?? '',
    user: null,
  }));

  return { events: dataRes.rows, activities, total };
}

// ─── getDailyStats ────────────────────────────────────────────────────────────

export async function getDailyStats(opts: {
  appId: string;
  from?: number;
  to?: number;
  days?: number;
}): Promise<{ date: string; views: number; visitors: number }[]> {
  const pool = getPool();
  const { appId, days = 7 } = opts;
  const from = opts.from ?? Date.now() - days * 24 * 60 * 60 * 1000;
  const to = opts.to ?? Date.now();

  const res = await pool.query(
    `SELECT to_char(to_timestamp(timestamp / 1000), 'Dy') as date,
            COUNT(*) as views,
            COUNT(DISTINCT "anonymousId") as visitors
     FROM analytics_events
     WHERE "appId" = $1 AND type = 'pageview' AND timestamp BETWEEN $2 AND $3
     GROUP BY date, date_trunc('day', to_timestamp(timestamp / 1000))
     ORDER BY date_trunc('day', to_timestamp(timestamp / 1000))`,
    [appId, from, to],
  );

  return res.rows.map((r) => ({
    date: r.date,
    views: parseInt(r.views, 10),
    visitors: parseInt(r.visitors, 10),
  }));
}

export async function getStatsByApp(opts: {
  from?: number;
  to?: number;
}): Promise<{ apps: Array<{ appId: string; pageViews: number; uniqueVisitors: number; sessions: number; events: number }> }> {
  const pool = getPool();
  const conditions: string[] = [];
  const params: unknown[] = [];
  let i = 1;

  if (opts.from) { conditions.push(`timestamp >= $${i++}`); params.push(opts.from); }
  if (opts.to) { conditions.push(`timestamp <= $${i++}`); params.push(opts.to); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await pool.query(
    `SELECT
       app_id AS "appId",
       COUNT(*) FILTER (WHERE type = 'pageview')::int AS "pageViews",
       COUNT(DISTINCT anonymous_id)::int AS "uniqueVisitors",
       COUNT(DISTINCT session_id)::int AS sessions,
       COUNT(*)::int AS events
     FROM analytics_events
     ${where}
     GROUP BY app_id
     ORDER BY COUNT(*) FILTER (WHERE type = 'pageview') DESC, COUNT(*) DESC`,
    params,
  );

  return { apps: result.rows };
}

export async function getUserActivity(
  analyticsUserId: string,
  opts: { limit?: number; offset?: number },
): Promise<{ events: Record<string, unknown>[]; sessions: Record<string, unknown>[]; total: number }> {
  const pool = getPool();
  const { limit = 100, offset = 0 } = opts;

  const userRes = await pool.query(
    `SELECT "appId", "anonymousIds" FROM analytics_users WHERE id = $1 LIMIT 1`,
    [analyticsUserId],
  );

  const user = userRes.rows[0];
  if (!user) {
    return { events: [], sessions: [], total: 0 };
  }

  const eventFilter = `WHERE "appId" = $1 AND "anonymousId" = ANY($2::text[])`;

  const [eventsRes, sessionsRes, countRes] = await Promise.all([
    pool.query(
      `SELECT * FROM analytics_events ${eventFilter}
       ORDER BY timestamp DESC
       LIMIT $3 OFFSET $4`,
      [user.appId, user.anonymousIds, limit, offset],
    ),
    pool.query(
      `SELECT * FROM analytics_sessions
       WHERE "analyticsUserId" = $1
       ORDER BY "startedAt" DESC`,
      [analyticsUserId],
    ),
    pool.query(
      `SELECT COUNT(*) FROM analytics_events ${eventFilter}`,
      [user.appId, user.anonymousIds],
    ),
  ]);

  return {
    events: eventsRes.rows,
    sessions: sessionsRes.rows,
    total: parseInt(countRes.rows[0].count, 10),
  };
}
