import { createHash, randomBytes } from 'crypto';
import { prisma } from '@/lib/db/prisma';
import { hasProAccess } from '@/lib/billing/plans';

const API_KEY_PREFIX = 'ss_live_';
const API_KEY_BYTES = 24;
const API_KEY_PREVIEW_LENGTH = 14;

export function createApiKeyToken() {
  return `${API_KEY_PREFIX}${randomBytes(API_KEY_BYTES).toString('base64url')}`;
}

export function hashApiKeyToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function apiKeyPreview(token: string) {
  return token.slice(0, API_KEY_PREVIEW_LENGTH);
}

export function parseBearerApiKey(header: string | null) {
  if (!header) return null;

  const [scheme, token] = header.split(' ');
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim();
}

export async function authenticateApiKey(header: string | null) {
  const token = parseBearerApiKey(header);
  if (!token) return null;

  const apiKey = await prisma.apiKey.findUnique({
    where: { tokenHash: hashApiKeyToken(token) },
    include: { user: true },
  });

  if (!apiKey || apiKey.revokedAt) return null;
  if (!hasProAccess(apiKey.user)) return null;

  await prisma.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() },
  }).catch(() => {});

  return apiKey;
}
