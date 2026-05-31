import { Hono } from 'hono';
import { getStatsByApp } from '../lib/storage.js';

export const statsByAppRouter = new Hono();

statsByAppRouter.get('/', async (c) => {
  try {
    const result = await getStatsByApp({
      from: c.req.query('from') ? parseInt(c.req.query('from')!, 10) : undefined,
      to: c.req.query('to') ? parseInt(c.req.query('to')!, 10) : undefined,
    });
    return c.json(result);
  } catch (err) {
    console.error('[StatsByApp] Error:', err);
    return c.json({ error: 'Internal server error' }, 500);
  }
});
