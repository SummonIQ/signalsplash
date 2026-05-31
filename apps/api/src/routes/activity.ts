import { Hono } from 'hono';
import { getActivityFeed } from '../lib/storage.js';

export const activityRouter = new Hono();

activityRouter.get('/', async (c) => {
  const q = c.req.query();
  if (!q.appId) return c.json({ error: 'appId is required' }, 400);

  try {
    const result = await getActivityFeed({
      appId: q.appId,
      limit: q.limit ? parseInt(q.limit, 10) : 50,
      offset: q.offset ? parseInt(q.offset, 10) : 0,
    });
    return c.json(result);
  } catch (err) {
    console.error('[Activity] Error:', err);
    return c.json({ error: 'Internal server error' }, 500);
  }
});
