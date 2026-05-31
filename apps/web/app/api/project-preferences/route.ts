import { NextResponse } from 'next/server';
import { headers } from 'next/headers';

import { auth } from '@/lib/auth/server';
import { APPS, ALL_APPS_ID } from '@/lib/dashboard/apps';
import {
  deleteProjectPreference,
  listProjectPreferences,
  renameProjectPreference,
} from '@/lib/dashboard/project-preferences';

function projectExists(appId: string) {
  return appId !== ALL_APPS_ID && APPS.some((app) => app.id === appId);
}

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

export async function GET() {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const preferences = await listProjectPreferences(userId);
  return NextResponse.json({ preferences });
}

export async function PATCH(req: Request) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const appId = typeof body?.appId === 'string' ? body.appId : '';
  const displayName = typeof body?.displayName === 'string' ? body.displayName.trim() : '';

  if (!projectExists(appId)) {
    return NextResponse.json({ error: 'Unknown project' }, { status: 400 });
  }
  if (displayName.length < 1 || displayName.length > 80) {
    return NextResponse.json({ error: 'Project name must be 1-80 characters.' }, { status: 400 });
  }

  const preference = await renameProjectPreference(userId, appId, displayName);
  return NextResponse.json({ preference });
}

export async function DELETE(req: Request) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const appId = searchParams.get('appId') ?? '';
  if (!projectExists(appId)) {
    return NextResponse.json({ error: 'Unknown project' }, { status: 400 });
  }

  const preference = await deleteProjectPreference(userId, appId);
  return NextResponse.json({ preference });
}
