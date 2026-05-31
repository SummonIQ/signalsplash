import pg from 'pg';

const { Pool } = pg;

type GlobalWithPool = typeof globalThis & {
  __signalsplashPool?: InstanceType<typeof Pool>;
  __signalsplashSchemaReady?: boolean;
};

function getDatabaseUrl(): string {
  const url =
    process.env.DATABASE_URL ??
    process.env.POSTGRES_URL ??
    process.env.POSTGRES_PRISMA_URL ??
    process.env.DATABASE_URL_UNPOOLED ??
    process.env.POSTGRES_URL_NON_POOLING;

  if (!url) {
    throw new Error('DATABASE_URL is not set');
  }

  return url;
}

function shouldUseSsl(databaseUrl: string): boolean {
  return !databaseUrl.includes('localhost') && !databaseUrl.includes('127.0.0.1');
}

export function getPool(): InstanceType<typeof Pool> {
  const g = globalThis as GlobalWithPool;
  if (!g.__signalsplashPool) {
    const url = getDatabaseUrl();
    g.__signalsplashPool = new Pool({
      connectionString: url,
      ssl: shouldUseSsl(url) ? { rejectUnauthorized: false } : undefined,
      max: 20,
    });
  }
  return g.__signalsplashPool;
}

/**
 * Ensures the analytics schema exists (idempotent).
 * Call once at startup.
 */
export async function ensureSchema(): Promise<void> {
  const g = globalThis as GlobalWithPool;
  if (g.__signalsplashSchemaReady) return;

  const pool = getPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY,
      app_id TEXT NOT NULL,
      session_id TEXT NOT NULL,
      anonymous_id TEXT NOT NULL,
      user_id TEXT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      properties JSONB,
      context JSONB,
      timestamp BIGINT NOT NULL,
      received_at BIGINT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS analytics_events_app_ts ON analytics_events (app_id, timestamp DESC);
    CREATE INDEX IF NOT EXISTS analytics_events_app_type_ts ON analytics_events (app_id, type, timestamp DESC);
    CREATE INDEX IF NOT EXISTS analytics_events_app_name_ts ON analytics_events (app_id, name, timestamp DESC);

    CREATE TABLE IF NOT EXISTS analytics_sessions (
      id TEXT PRIMARY KEY,
      app_id TEXT NOT NULL,
      anonymous_id TEXT NOT NULL,
      user_id TEXT,
      analytics_user_id TEXT,
      started_at BIGINT NOT NULL,
      last_activity_at BIGINT NOT NULL,
      page_views INTEGER NOT NULL DEFAULT 0,
      entry_page TEXT NOT NULL DEFAULT '',
      entry_referrer TEXT NOT NULL DEFAULT '',
      exit_page TEXT,
      duration BIGINT,
      country TEXT,
      device_type TEXT NOT NULL DEFAULT 'desktop',
      browser TEXT NOT NULL DEFAULT 'Unknown',
      user_agent TEXT,
      ip_address TEXT
    );
    CREATE INDEX IF NOT EXISTS analytics_sessions_app_ts ON analytics_sessions (app_id, started_at DESC);

    CREATE TABLE IF NOT EXISTS analytics_users (
      id TEXT PRIMARY KEY,
      app_id TEXT NOT NULL,
      user_id TEXT,
      email TEXT,
      name TEXT,
      fingerprint TEXT NOT NULL,
      anonymous_ids TEXT[] NOT NULL DEFAULT '{}',
      user_agent TEXT,
      ip_addresses TEXT[] NOT NULL DEFAULT '{}',
      first_seen_at BIGINT NOT NULL,
      last_seen_at BIGINT NOT NULL,
      session_count INTEGER NOT NULL DEFAULT 0,
      total_page_views INTEGER NOT NULL DEFAULT 0,
      device_type TEXT,
      country TEXT,
      browser TEXT,
      traits JSONB
    );
    CREATE INDEX IF NOT EXISTS analytics_users_app_ts ON analytics_users (app_id, last_seen_at DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS analytics_users_app_fp ON analytics_users (app_id, fingerprint);
  `);

  g.__signalsplashSchemaReady = true;
}
