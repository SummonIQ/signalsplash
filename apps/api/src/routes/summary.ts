import { Hono } from 'hono';
import { getSummary } from '../lib/storage.js';

export const summaryRouter = new Hono();

summaryRouter.get('/', async (c) => {
  const q = c.req.query();
  if (!q.appId) return c.json({ error: 'appId is required' }, 400);

  try {
    const summary = await getSummary({
      appId: q.appId,
      from: q.from ? parseInt(q.from, 10) : undefined,
      to: q.to ? parseInt(q.to, 10) : undefined,
    });
    return c.json(summary);
  } catch (err) {
    console.error('[Summary] Error:', err);
    return c.json({ error: 'Internal server error' }, 500);
  }
});
