import { Hono } from 'hono';

export const healthRouter = new Hono();

healthRouter.get('/', (c) =>
  c.json({
    status: 'ok',
    service: 'signalsplash-api',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
  }),
);
