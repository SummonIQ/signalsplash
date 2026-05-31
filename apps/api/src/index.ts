import './lib/env.js';

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';

import { eventsRouter } from './routes/events.js';
import { summaryRouter } from './routes/summary.js';
import { sessionsRouter } from './routes/sessions.js';
import { usersRouter } from './routes/users.js';
import { activityRouter } from './routes/activity.js';
import { dailyRouter } from './routes/daily.js';
import { healthRouter } from './routes/health.js';
import { statsByAppRouter } from './routes/stats-by-app.js';

const app = new Hono();

const port = parseInt(process.env.PORT ?? '20030', 10);

const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '*').split(',').map((o) => o.trim());

app.use(
  '*',
  cors({
    origin: allowedOrigins.length === 1 && allowedOrigins[0] === '*' ? '*' : allowedOrigins,
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-App-Id'],
    maxAge: 86400,
  }),
);

app.use('*', logger());

app.route('/health', healthRouter);
app.route('/api/events', eventsRouter);
app.route('/api/summary', summaryRouter);
app.route('/api/sessions', sessionsRouter);
app.route('/api/users', usersRouter);
app.route('/api/activity', activityRouter);
app.route('/api/daily', dailyRouter);
app.route('/api/stats-by-app', statsByAppRouter);

app.notFound((c) => c.json({ error: 'Not found' }, 404));
app.onError((err, c) => {
  console.error('[API] Unhandled error:', err);
  return c.json({ error: 'Internal server error' }, 500);
});

export default {
  port,
  fetch: app.fetch,
};

console.log(`[SignalSplash API] Listening on port ${port}`);
