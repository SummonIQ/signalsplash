import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/current-user';
import { prisma } from '@/lib/db/prisma';

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const body = (await req.json()) as { app?: string };
  if (!body.app) return NextResponse.json({ error: 'missing app param' }, { status: 400 });

  await prisma.githubIntegration.deleteMany({
    where: { userId: user.id, appId: body.app },
  });

  return NextResponse.json({ ok: true });
}
