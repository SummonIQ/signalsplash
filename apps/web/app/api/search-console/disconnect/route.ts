import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { headers } from 'next/headers';

export async function POST() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await prisma.googleSearchConsoleToken.deleteMany({ where: { userId: session.user.id } });
  return NextResponse.json({ success: true });
}
