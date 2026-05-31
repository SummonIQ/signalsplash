import { pool } from '@/lib/db/pool';

let annotationsTableReady: Promise<void> | null = null;

export async function ensureAnnotationsTable() {
  if (!annotationsTableReady) {
    annotationsTableReady = pool.query(`
      CREATE TABLE IF NOT EXISTS dashboard_annotations (
        id TEXT PRIMARY KEY,
        "userId" TEXT NOT NULL,
        "appId" TEXT NOT NULL,
        ts BIGINT NOT NULL,
        label TEXT NOT NULL,
        color TEXT,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS dashboard_annotations_user_app_ts_idx
        ON dashboard_annotations ("userId", "appId", ts);
    `).then(() => undefined);
  }
  await annotationsTableReady;
}

export interface AnnotationRow {
  id: string;
  appId: string;
  ts: number;
  label: string;
  color: string | null;
}

export async function listAnnotations(userId: string, appId: string | null, from?: number, to?: number): Promise<AnnotationRow[]> {
  await ensureAnnotationsTable();
  const params: unknown[] = [userId];
  let where = '"userId" = $1';
  let i = 2;
  if (appId) {
    where += ` AND "appId" = $${i++}`;
    params.push(appId);
  }
  if (from !== undefined) {
    where += ` AND ts >= $${i++}`;
    params.push(from);
  }
  if (to !== undefined) {
    where += ` AND ts <= $${i++}`;
    params.push(to);
  }
  const res = await pool.query(
    `SELECT id, "appId", ts, label, color FROM dashboard_annotations WHERE ${where} ORDER BY ts ASC`,
    params,
  );
  return res.rows.map((r) => ({
    id: r.id,
    appId: r.appId,
    ts: typeof r.ts === 'string' ? parseInt(r.ts, 10) : r.ts,
    label: r.label,
    color: r.color,
  }));
}

export async function createAnnotation(userId: string, appId: string, ts: number, label: string, color: string | null): Promise<AnnotationRow> {
  await ensureAnnotationsTable();
  const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await pool.query(
    `INSERT INTO dashboard_annotations (id, "userId", "appId", ts, label, color) VALUES ($1, $2, $3, $4, $5, $6)`,
    [id, userId, appId, ts, label, color],
  );
  return { id, appId, ts, label, color };
}

export async function deleteAnnotation(userId: string, id: string): Promise<boolean> {
  await ensureAnnotationsTable();
  const res = await pool.query(`DELETE FROM dashboard_annotations WHERE id = $1 AND "userId" = $2`, [id, userId]);
  return (res.rowCount ?? 0) > 0;
}
