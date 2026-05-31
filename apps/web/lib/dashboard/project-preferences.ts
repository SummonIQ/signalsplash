import { prisma } from '@/lib/db/prisma';
import { APPS, type AppConfig } from '@/lib/dashboard/apps';

export interface ProjectPreference {
  appId: string;
  displayName: string | null;
  deletedAt: string | null;
}

let tableReady = false;

async function ensureProjectPreferencesTable() {
  if (tableReady) return;

  await prisma.$executeRaw`
    CREATE TABLE IF NOT EXISTS project_preferences (
      "userId" TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      "appId" TEXT NOT NULL,
      "displayName" TEXT,
      "deletedAt" TIMESTAMPTZ,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY ("userId", "appId")
    )
  `;
  await prisma.$executeRaw`
    CREATE INDEX IF NOT EXISTS project_preferences_user_app_idx
    ON project_preferences ("userId", "appId")
  `;

  tableReady = true;
}

export async function listProjectPreferences(userId: string): Promise<ProjectPreference[]> {
  await ensureProjectPreferencesTable();

  const rows = await prisma.$queryRaw<Array<{
    appId: string;
    displayName: string | null;
    deletedAt: Date | null;
  }>>`
    SELECT "appId", "displayName", "deletedAt"
    FROM project_preferences
    WHERE "userId" = ${userId}
  `;

  return rows.map((row) => ({
    appId: row.appId,
    displayName: row.displayName,
    deletedAt: row.deletedAt?.toISOString() ?? null,
  }));
}

export async function listVisibleProjects(userId: string): Promise<AppConfig[]> {
  const preferences = Object.fromEntries(
    (await listProjectPreferences(userId)).map((preference) => [preference.appId, preference]),
  );

  return APPS
    .filter((app) => !preferences[app.id]?.deletedAt)
    .map((app) => {
      const displayName = preferences[app.id]?.displayName;
      return displayName ? { ...app, name: displayName } : app;
    });
}

export async function getProjectPreference(
  userId: string,
  appId: string,
): Promise<ProjectPreference | null> {
  await ensureProjectPreferencesTable();

  const rows = await prisma.$queryRaw<Array<{
    appId: string;
    displayName: string | null;
    deletedAt: Date | null;
  }>>`
    SELECT "appId", "displayName", "deletedAt"
    FROM project_preferences
    WHERE "userId" = ${userId} AND "appId" = ${appId}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;

  return {
    appId: row.appId,
    displayName: row.displayName,
    deletedAt: row.deletedAt?.toISOString() ?? null,
  };
}

export async function renameProjectPreference(
  userId: string,
  appId: string,
  displayName: string,
): Promise<ProjectPreference> {
  await ensureProjectPreferencesTable();

  const rows = await prisma.$queryRaw<Array<{
    appId: string;
    displayName: string | null;
    deletedAt: Date | null;
  }>>`
    INSERT INTO project_preferences ("userId", "appId", "displayName", "deletedAt", "updatedAt")
    VALUES (${userId}, ${appId}, ${displayName}, NULL, now())
    ON CONFLICT ("userId", "appId")
    DO UPDATE SET "displayName" = EXCLUDED."displayName", "deletedAt" = NULL, "updatedAt" = now()
    RETURNING "appId", "displayName", "deletedAt"
  `;
  const row = rows[0];

  return {
    appId: row.appId,
    displayName: row.displayName,
    deletedAt: row.deletedAt?.toISOString() ?? null,
  };
}

export async function deleteProjectPreference(
  userId: string,
  appId: string,
): Promise<ProjectPreference> {
  await ensureProjectPreferencesTable();

  const rows = await prisma.$queryRaw<Array<{
    appId: string;
    displayName: string | null;
    deletedAt: Date | null;
  }>>`
    INSERT INTO project_preferences ("userId", "appId", "deletedAt", "updatedAt")
    VALUES (${userId}, ${appId}, now(), now())
    ON CONFLICT ("userId", "appId")
    DO UPDATE SET "deletedAt" = now(), "updatedAt" = now()
    RETURNING "appId", "displayName", "deletedAt"
  `;
  const row = rows[0];

  return {
    appId: row.appId,
    displayName: row.displayName,
    deletedAt: row.deletedAt?.toISOString() ?? null,
  };
}
