import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/server';
import {
  countFunnelSteps,
  deleteFunnel,
  listFunnels,
  upsertFunnel,
  type FunnelRow,
  type FunnelStep,
} from '@/lib/dashboard/funnels-goals-storage';

export const runtime = 'nodejs';

async function requireUserId() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

export async function GET(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const appId = req.nextUrl.searchParams.get('app');
  const from = req.nextUrl.searchParams.get('from') ? Number(req.nextUrl.searchParams.get('from')) : undefined;
  const to = req.nextUrl.searchParams.get('to') ? Number(req.nextUrl.searchParams.get('to')) : undefined;
  const funnels = await listFunnels(userId, appId);
  const funnelsWithCounts = await Promise.all(
    funnels.map(async (funnel) => ({
      ...funnel,
      stepCounts: await countFunnelSteps(funnel.appId, funnel.steps, from, to),
    })),
  );
  return NextResponse.json({ funnels: funnelsWithCounts });
}

export async function POST(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const body = (await req.json()) as Partial<FunnelRow>;
  if (!body.id || !body.appId || !body.name?.trim() || !Array.isArray(body.steps)) {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }
  const cleanSteps = (body.steps as FunnelStep[]).filter((s) => s?.eventName?.trim());
  if (cleanSteps.length === 0) {
    return NextResponse.json({ error: 'no steps' }, { status: 400 });
  }
  await upsertFunnel(userId, {
    id: body.id,
    appId: body.appId,
    name: body.name.trim(),
    steps: cleanSteps,
    createdAt: body.createdAt ?? Date.now(),
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'missing id' }, { status: 400 });
  await deleteFunnel(userId, id);
  return NextResponse.json({ ok: true });
}
