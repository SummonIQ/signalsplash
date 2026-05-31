import { Pool } from 'pg';

declare global {
  // eslint-disable-next-line no-var
  var _pgPool: Pool | undefined;
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set');
  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ssl: { rejectUnauthorized: false },
  });
}

export const pool: Pool = globalThis._pgPool ?? createPool();

if (process.env.NODE_ENV !== 'production') globalThis._pgPool = pool;

// Reconnect helper — retries once on ENOTFOUND/connection errors (Neon cold start)
export async function queryWithRetry(
  text: string,
  values?: unknown[],
  retries = 1,
// eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any> {
  try {
    return await pool.query(text, values);
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException).code;
    if (retries > 0 && (code === 'ENOTFOUND' || code === 'ECONNREFUSED' || code === 'ETIMEDOUT')) {
      await new Promise((r) => setTimeout(r, 500));
      return queryWithRetry(text, values, retries - 1);
    }
    throw err;
  }
}
