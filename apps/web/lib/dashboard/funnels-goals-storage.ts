import { pool } from '@/lib/db/pool';
import { APPS } from '@/lib/dashboard/apps';
import {
  INTERNAL_DASHBOARD_PATH_REGEX,
  excludeInternalSignalSplashEventSql,
} from '@/lib/dashboard/internal-activity';

let configTablesReady: Promise<void> | null = null;

export async function ensureDashboardConfigTables() {
  if (!configTablesReady) {
    configTablesReady = pool.query(`
      CREATE TABLE IF NOT EXISTS dashboard_funnels (
        id TEXT PRIMARY KEY,
        "userId" TEXT NOT NULL,
        "appId" TEXT NOT NULL,
        name TEXT NOT NULL,
        steps JSONB NOT NULL,
        "createdAt" BIGINT NOT NULL,
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS dashboard_funnels_user_app_idx
        ON dashboard_funnels ("userId", "appId");

      CREATE TABLE IF NOT EXISTS dashboard_goals (
        id TEXT PRIMARY KEY,
        "userId" TEXT NOT NULL,
        "appId" TEXT NOT NULL,
        name TEXT NOT NULL,
        kind TEXT NOT NULL,
        match TEXT NOT NULL,
        target INTEGER NOT NULL DEFAULT 10,
        description TEXT,
        "createdAt" BIGINT NOT NULL,
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS dashboard_goals_user_app_idx
        ON dashboard_goals ("userId", "appId");
      ALTER TABLE dashboard_goals
        ADD COLUMN IF NOT EXISTS target INTEGER NOT NULL DEFAULT 10;
    `).then(() => undefined);
  }
  await configTablesReady;
}

export interface FunnelStep {
  id: string;
  eventName: string;
}

export interface FunnelRow {
  id: string;
  appId: string;
  name: string;
  steps: FunnelStep[];
  createdAt: number;
}

export type GoalKind = 'event' | 'pageview';

export interface GoalRow {
  id: string;
  appId: string;
  name: string;
  kind: GoalKind;
  match: string;
  target: number;
  description: string | null;
  createdAt: number;
}

export async function listFunnels(userId: string, appId: string | null): Promise<FunnelRow[]> {
  await ensureDashboardConfigTables();
  const params: unknown[] = [userId];
  let where = '"userId" = $1';
  if (appId) {
    where += ' AND "appId" = $2';
    params.push(appId);
  } else {
    where += ' AND "appId" = ANY($2::text[])';
    params.push(APPS.map((app) => app.id));
  }
  const res = await pool.query(
    `SELECT id, "appId", name, steps, "createdAt"
     FROM dashboard_funnels
     WHERE ${where}
     ORDER BY "createdAt" DESC`,
    params,
  );
  return res.rows.map((r) => ({
    id: r.id,
    appId: r.appId,
    name: r.name,
    steps: r.steps as FunnelStep[],
    createdAt: Number(r.createdAt),
  }));
}

export async function upsertFunnel(userId: string, funnel: FunnelRow): Promise<void> {
  await ensureDashboardConfigTables();
  await pool.query(
    `INSERT INTO dashboard_funnels (id, "userId", "appId", name, steps, "createdAt")
     VALUES ($1, $2, $3, $4, $5::jsonb, $6)
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name,
       steps = EXCLUDED.steps,
       "appId" = EXCLUDED."appId",
       "updatedAt" = NOW()`,
    [funnel.id, userId, funnel.appId, funnel.name, JSON.stringify(funnel.steps), funnel.createdAt],
  );
}

export async function deleteFunnel(userId: string, id: string): Promise<void> {
  await ensureDashboardConfigTables();
  await pool.query(
    `DELETE FROM dashboard_funnels WHERE id = $1 AND "userId" = $2`,
    [id, userId],
  );
}

export async function listGoals(userId: string, appId: string | null): Promise<GoalRow[]> {
  await ensureDashboardConfigTables();
  const params: unknown[] = [userId];
  let where = '"userId" = $1';
  if (appId) {
    where += ' AND "appId" = $2';
    params.push(appId);
  } else {
    where += ' AND "appId" = ANY($2::text[])';
    params.push(APPS.map((app) => app.id));
  }
  const res = await pool.query(
    `SELECT id, "appId", name, kind, match, target, description, "createdAt"
     FROM dashboard_goals
     WHERE ${where}
     ORDER BY "createdAt" DESC`,
    params,
  );
  return res.rows.map((r) => ({
    id: r.id,
    appId: r.appId,
    name: r.name,
    kind: r.kind as GoalKind,
    match: r.match,
    target: Number(r.target ?? 10),
    description: r.description,
    createdAt: Number(r.createdAt),
  }));
}

export async function upsertGoal(userId: string, goal: GoalRow): Promise<void> {
  await ensureDashboardConfigTables();
  await pool.query(
    `INSERT INTO dashboard_goals (id, "userId", "appId", name, kind, match, target, description, "createdAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name,
       kind = EXCLUDED.kind,
       match = EXCLUDED.match,
       target = EXCLUDED.target,
       description = EXCLUDED.description,
       "appId" = EXCLUDED."appId",
       "updatedAt" = NOW()`,
    [goal.id, userId, goal.appId, goal.name, goal.kind, goal.match, goal.target, goal.description, goal.createdAt],
  );
}

export async function deleteGoal(userId: string, id: string): Promise<void> {
  await ensureDashboardConfigTables();
  await pool.query(
    `DELETE FROM dashboard_goals WHERE id = $1 AND "userId" = $2`,
    [id, userId],
  );
}

export async function countGoalConversions(
  appId: string,
  goal: GoalRow,
  from?: number,
  to?: number,
): Promise<number> {
  const conditions: string[] = ['e."appId" = $1'];
  const params: unknown[] = [appId];
  conditions.push(excludeInternalSignalSplashEventSql('e', `$${params.length + 1}`));
  params.push(INTERNAL_DASHBOARD_PATH_REGEX);
  if (goal.kind === 'pageview') {
    conditions.push(`e.type = 'pageview'`);
    conditions.push(`e.context->'page'->>'path' = $${params.length + 1}`);
    params.push(goal.match);
  } else {
    conditions.push(`e.name = $${params.length + 1}`);
    params.push(goal.match);
  }
  if (from) { conditions.push(`e.timestamp >= $${params.length + 1}`); params.push(from); }
  if (to) { conditions.push(`e.timestamp <= $${params.length + 1}`); params.push(to); }

  const res = await pool.query(
    `SELECT COUNT(*)::int AS count
     FROM analytics_events e
     WHERE ${conditions.join(' AND ')}`,
    params,
  );
  return Number(res.rows[0]?.count ?? 0);
}

export async function countFunnelSteps(
  appId: string,
  steps: FunnelStep[],
  from?: number,
  to?: number,
): Promise<Array<{ name: string; count: number }>> {
  if (steps.length === 0) return [];
  const params: unknown[] = [appId, INTERNAL_DASHBOARD_PATH_REGEX];
  const time: string[] = [];
  if (from) { time.push(`e.timestamp >= $${params.length + 1}`); params.push(from); }
  if (to) { time.push(`e.timestamp <= $${params.length + 1}`); params.push(to); }
  const timeWhere = time.length ? ` AND ${time.join(' AND ')}` : '';

  const results: Array<{ name: string; count: number }> = [];
  for (const step of steps) {
    const stepParams = [...params, step.eventName];
    const idx = stepParams.length;
    const res = await pool.query(
      `SELECT COUNT(DISTINCT e."sessionId")::int AS count
       FROM analytics_events e
       WHERE e."appId" = $1
         AND ${excludeInternalSignalSplashEventSql('e', '$2')}
         ${timeWhere}
         AND e.name = $${idx}`,
      stepParams,
    );
    results.push({ name: step.eventName, count: Number(res.rows[0]?.count ?? 0) });
  }
  return results;
}
