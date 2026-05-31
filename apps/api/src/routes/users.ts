import { Hono } from 'hono';
import { getUser, getUserActivity, getUsers, updateUser } from '../lib/storage.js';

export const usersRouter = new Hono();

usersRouter.get('/', async (c) => {
  const q = c.req.query();
  if (!q.appId) return c.json({ error: 'appId is required' }, 400);

  try {
    const result = await getUsers({
      appId: q.appId,
      from: q.from ? parseInt(q.from, 10) : undefined,
      to: q.to ? parseInt(q.to, 10) : undefined,
      search: q.search,
      limit: q.limit ? parseInt(q.limit, 10) : 50,
      offset: q.offset ? parseInt(q.offset, 10) : 0,
    });
    return c.json(result);
  } catch (err) {
    console.error('[Users] Error:', err);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

usersRouter.get('/:id', async (c) => {
  try {
    const user = await getUser(c.req.param('id'));
    if (!user) return c.json({ error: 'User not found' }, 404);
    return c.json({ user });
  } catch (err) {
    console.error('[Users] GET by id error:', err);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

usersRouter.patch('/:id', async (c) => {
  try {
    const body = await c.req.json();
    const user = await updateUser(c.req.param('id'), {
      email: typeof body.email === 'string' || body.email === null ? body.email : undefined,
      name: typeof body.name === 'string' || body.name === null ? body.name : undefined,
      traits: body.traits && typeof body.traits === 'object' ? body.traits : undefined,
    });

    if (!user) return c.json({ error: 'User not found' }, 404);
    return c.json({ user });
  } catch (err) {
    console.error('[Users] PATCH error:', err);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

usersRouter.get('/:id/activity', async (c) => {
  try {
    const result = await getUserActivity(c.req.param('id'), {
      limit: c.req.query('limit') ? parseInt(c.req.query('limit')!, 10) : 100,
      offset: c.req.query('offset') ? parseInt(c.req.query('offset')!, 10) : 0,
    });
    return c.json(result);
  } catch (err) {
    console.error('[Users] Activity error:', err);
    return c.json({ error: 'Internal server error' }, 500);
  }
});
