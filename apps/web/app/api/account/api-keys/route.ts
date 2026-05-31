import { NextRequest, NextResponse } from 'next/server';
import { apiKeyPreview, createApiKeyToken, hashApiKeyToken } from '@/lib/api-keys';
import { getCurrentUserFromHeaders } from '@/lib/auth/current-user';
import { hasProAccess } from '@/lib/billing/plans';
import { prisma } from '@/lib/db/prisma';

export const runtime = 'nodejs';

function serializeApiKey(apiKey: {
  id: string;
  name: string;
  tokenPrefix: string;
  createdAt: Date;
  updatedAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
}) {
  return {
    id: apiKey.id,
    name: apiKey.name,
    tokenPrefix: apiKey.tokenPrefix,
    createdAt: apiKey.createdAt,
    updatedAt: apiKey.updatedAt,
    lastUsedAt: apiKey.lastUsedAt,
    revokedAt: apiKey.revokedAt,
  };
}

export async function GET(req: NextRequest) {
  const user = await getCurrentUserFromHeaders(req.headers);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!hasProAccess(user)) {
    return NextResponse.json({
      canUseApi: false,
      apiKeys: [],
    });
  }

  const apiKeys = await prisma.apiKey.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({
    canUseApi: hasProAccess(user),
    apiKeys: apiKeys.map(serializeApiKey),
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUserFromHeaders(req.headers);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!hasProAccess(user)) {
    return NextResponse.json({ error: 'API access is a Pro feature.' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const name = typeof body?.name === 'string' && body.name.trim() ? body.name.trim() : 'Server SDK';
  const token = createApiKeyToken();

  const apiKey = await prisma.apiKey.create({
    data: {
      userId: user.id,
      name,
      tokenHash: hashApiKeyToken(token),
      tokenPrefix: apiKeyPreview(token),
    },
  });

  return NextResponse.json({
    apiKey: serializeApiKey(apiKey),
    token,
  });
}
