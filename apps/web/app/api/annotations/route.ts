import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/server';
import { createAnnotation, deleteAnnotation, listAnnotations } from '@/lib/dashboard/annotations-storage';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const appId = searchParams.get('appId');
  const from = searchParams.get('from') ? Number(searchParams.get('from')) : undefined;
  const to = searchParams.get('to') ? Number(searchParams.get('to')) : undefined;

  const rows = await listAnnotations(session.user.id, appId === '__all__' ? null : appId, from, to);
  return NextResponse.json({ annotations: rows });
}

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const appId = typeof body.appId === 'string' ? body.appId : null;
  const ts = typeof body.ts === 'number' ? body.ts : null;
  const label = typeof body.label === 'string' ? body.label.trim() : '';
  const color = typeof body.color === 'string' ? body.color : null;

  if (!appId || !ts || !label) {
    return NextResponse.json({ error: 'appId, ts, and label are required' }, { status: 400 });
  }

  const row = await createAnnotation(session.user.id, appId, ts, label, color);
  return NextResponse.json({ annotation: row });
}

export async function DELETE(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  const ok = await deleteAnnotation(session.user.id, id);
  return NextResponse.json({ ok });
}
