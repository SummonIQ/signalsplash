import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { requireReadApiKey } from '@/lib/public-api';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireReadApiKey(req.headers.get('authorization'));
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const appId = searchParams.get('appId');
  const type = searchParams.get('type');
  const from = searchParams.get('from') ? Number(searchParams.get('from')) : undefined;
  const to = searchParams.get('to') ? Number(searchParams.get('to')) : undefined;
  const limit = Math.min(Number(searchParams.get('limit') ?? 500), 2000);
  const offset = Number(searchParams.get('offset') ?? 0);

  const conditions: string[] = [];
  const params: unknown[] = [];
  let index = 1;

  if (appId && appId !== '__all__') {
    conditions.push(`"appId" = $${index++}`);
    params.push(appId);
  }

  if (type) {
    conditions.push(`type = $${index++}`);
    params.push(type);
  }
  if (from) {
    conditions.push(`timestamp >= $${index++}`);
    params.push(from);
  }
  if (to) {
    conditions.push(`timestamp <= $${index++}`);
    params.push(to);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await pool.query(`SELECT COUNT(*) FROM analytics_events ${where}`, params);
  const dataRes = await pool.query(
    `SELECT id, name, type, properties, context, timestamp, "sessionId", "anonymousId", "userId", "appId"
     FROM analytics_events ${where}
     ORDER BY timestamp DESC
     LIMIT $${index} OFFSET $${index + 1}`,
    [...params, limit, offset],
  );

  return NextResponse.json({
    events: dataRes.rows,
    total: parseInt(countRes.rows[0].count, 10),
  });
}
