import { Hono } from 'hono';
import { addEvents, getEvents } from '../lib/storage.js';

export const eventsRouter = new Hono();

function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? '127.0.0.1';
}

eventsRouter.post('/', async (c) => {
  try {
    const body = await c.req.json();
    const { appId, events } = body as { appId?: string; events?: unknown[] };

    if (!appId || typeof appId !== 'string') {
      return c.json({ error: 'appId is required and must be a string' }, 400);
    }
    if (!Array.isArray(events) || events.length === 0) {
      return c.json({ error: 'events must be a non-empty array' }, 400);
    }

    const ipAddress = getClientIp(c.req.raw);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await addEvents(appId, events as any, ipAddress);

    console.log(`[Events] Received ${events.length} events for ${appId}`);
    return c.json({ success: true, count: events.length });
  } catch (err) {
    console.error('[Events] Error:', err);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

eventsRouter.get('/', async (c) => {
  try {
    const q = c.req.query();
    const result = await getEvents({
      appId: q.appId,
      from: q.from ? parseInt(q.from, 10) : undefined,
      to: q.to ? parseInt(q.to, 10) : undefined,
      type: q.type,
      path: q.path,
      limit: q.limit ? parseInt(q.limit, 10) : 100,
      offset: q.offset ? parseInt(q.offset, 10) : 0,
    });
    return c.json(result);
  } catch (err) {
    console.error('[Events] GET Error:', err);
    return c.json({ error: 'Internal server error' }, 500);
  }
});
