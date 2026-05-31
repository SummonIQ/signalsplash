import { Hono } from 'hono';
import { getSessions } from '../lib/storage.js';

export const sessionsRouter = new Hono();

sessionsRouter.get('/', async (c) => {
  const q = c.req.query();
  if (!q.appId) return c.json({ error: 'appId is required' }, 400);

  try {
    const result = await getSessions({
      appId: q.appId,
      from: q.from ? parseInt(q.from, 10) : undefined,
      to: q.to ? parseInt(q.to, 10) : undefined,
      limit: q.limit ? parseInt(q.limit, 10) : 50,
      offset: q.offset ? parseInt(q.offset, 10) : 0,
    });
    return c.json(result);
  } catch (err) {
    console.error('[Sessions] Error:', err);
    return c.json({ error: 'Internal server error' }, 500);
  }
});
