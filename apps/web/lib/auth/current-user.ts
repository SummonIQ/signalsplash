import { headers } from 'next/headers';
import { prisma } from '@/lib/db/prisma';
import { auth } from '@/lib/auth/server';

export async function getCurrentUserFromHeaders(requestHeaders: Headers) {
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session?.user?.id) return null;

  return prisma.user.findUnique({
    where: { id: session.user.id },
  });
}

export async function getCurrentUser() {
  return getCurrentUserFromHeaders(await headers());
}
