import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth/server';
import {
  countGoalConversions,
  deleteGoal,
  listGoals,
  upsertGoal,
  type GoalKind,
  type GoalRow,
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
  const goals = await listGoals(userId, appId);
  const goalsWithProgress = await Promise.all(
    goals.map(async (goal) => ({
      ...goal,
      conversions: await countGoalConversions(goal.appId, goal, from, to),
    })),
  );
  return NextResponse.json({ goals: goalsWithProgress });
}

export async function POST(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const body = (await req.json()) as Partial<GoalRow>;
  if (
    !body.id || !body.appId || !body.name?.trim() ||
    !body.match?.trim() ||
    (body.kind !== 'event' && body.kind !== 'pageview')
  ) {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }
  const target = Number(body.target);
  await upsertGoal(userId, {
    id: body.id,
    appId: body.appId,
    name: body.name.trim(),
    kind: body.kind as GoalKind,
    match: body.match.trim(),
    target: Number.isFinite(target) ? Math.max(1, Math.floor(target)) : 10,
    description: body.description?.trim() || null,
    createdAt: body.createdAt ?? Date.now(),
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'missing id' }, { status: 400 });
  await deleteGoal(userId, id);
  return NextResponse.json({ ok: true });
}
