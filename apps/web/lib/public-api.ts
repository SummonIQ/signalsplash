import { NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/api-keys';

export async function requireReadApiKey(header: string | null) {
  const apiKey = await authenticateApiKey(header);
  if (!apiKey) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: 'A valid Pro API key is required.' }, { status: 401 }),
    };
  }

  return {
    ok: true as const,
    apiKey,
  };
}
