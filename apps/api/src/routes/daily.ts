import { Hono } from 'hono';
import { getDailyStats } from '../lib/storage.js';

export const dailyRouter = new Hono();

dailyRouter.get('/', async (c) => {
  const q = c.req.query();
  if (!q.appId) return c.json({ error: 'appId is required' }, 400);

  try {
    const result = await getDailyStats({
      appId: q.appId,
      from: q.from ? parseInt(q.from, 10) : undefined,
      to: q.to ? parseInt(q.to, 10) : undefined,
      days: q.days ? parseInt(q.days, 10) : 7,
    });
    return c.json(result);
  } catch (err) {
    console.error('[Daily] Error:', err);
    return c.json({ error: 'Internal server error' }, 500);
  }
});
