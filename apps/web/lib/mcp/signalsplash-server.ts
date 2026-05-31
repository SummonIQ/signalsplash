import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';

type ToolArgs = Record<string, unknown>;

const appRangeProps = {
  appId: { type: 'string', description: 'SignalSplash app ID' },
  from: { type: 'number', description: 'Optional range start, Unix milliseconds' },
  to: { type: 'number', description: 'Optional range end, Unix milliseconds' },
} as const;

const tools = [
  {
    name: 'signalsplash_get_overview',
    description:
      'Return the combined dashboard overview bundle for one app: summary, daily trend, activity heatmap, event funnel, traffic sources, web vitals, and recent sessions.',
    inputSchema: {
      type: 'object',
      properties: {
        ...appRangeProps,
        timezone: { type: 'string', description: 'IANA timezone for bucketed chart data' },
      },
      required: ['appId'],
    },
  },
  {
    name: 'signalsplash_get_summary',
    description: 'Return dashboard summary metrics and top pages/referrers/countries/devices for one app.',
    inputSchema: { type: 'object', properties: appRangeProps, required: ['appId'] },
  },
  {
    name: 'signalsplash_get_daily',
    description: 'Return page-view and visitor trend buckets for one app.',
    inputSchema: { type: 'object', properties: appRangeProps, required: ['appId'] },
  },
  {
    name: 'signalsplash_get_events',
    description: 'Return raw analytics events, optionally filtered by event type and paginated.',
    inputSchema: {
      type: 'object',
      properties: {
        ...appRangeProps,
        type: { type: 'string', description: 'Optional event type filter' },
        limit: { type: 'number', description: 'Maximum events to return' },
        offset: { type: 'number', description: 'Pagination offset' },
      },
    },
  },
  {
    name: 'signalsplash_get_users',
    description: 'Return analytics users for one app, with optional search and pagination.',
    inputSchema: {
      type: 'object',
      properties: {
        ...appRangeProps,
        search: { type: 'string', description: 'Optional user ID or email search' },
        limit: { type: 'number', description: 'Maximum users to return' },
        offset: { type: 'number', description: 'Pagination offset' },
      },
      required: ['appId'],
    },
  },
  {
    name: 'signalsplash_get_sessions',
    description: 'Return analytics sessions for one app, with duration, device, browser, and page-count data.',
    inputSchema: {
      type: 'object',
      properties: {
        ...appRangeProps,
        limit: { type: 'number', description: 'Maximum sessions to return' },
        offset: { type: 'number', description: 'Pagination offset' },
      },
      required: ['appId'],
    },
  },
  {
    name: 'signalsplash_get_activity_heatmap',
    description: 'Return day-of-week by hour activity heatmap counts for one app.',
    inputSchema: {
      type: 'object',
      properties: {
        ...appRangeProps,
        timezone: { type: 'string', description: 'IANA timezone for bucketing' },
      },
      required: ['appId'],
    },
  },
  {
    name: 'signalsplash_get_funnel',
    description: 'Return the top non-pageview event funnel steps for one app.',
    inputSchema: {
      type: 'object',
      properties: {
        ...appRangeProps,
        limit: { type: 'number', description: 'Maximum funnel steps to return' },
      },
      required: ['appId'],
    },
  },
  {
    name: 'signalsplash_get_traffic_sources',
    description: 'Return acquisition channels, referrers, campaigns, and source share for one app.',
    inputSchema: { type: 'object', properties: appRangeProps, required: ['appId'] },
  },
  {
    name: 'signalsplash_get_web_vitals',
    description: 'Return Core Web Vitals metrics and samples for one app.',
    inputSchema: { type: 'object', properties: appRangeProps, required: ['appId'] },
  },
  {
    name: 'signalsplash_get_clickstream',
    description: 'Return the ordered event clickstream for a session ID.',
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: { type: 'string', description: 'Analytics session ID' },
      },
      required: ['sessionId'],
    },
  },
];

function assertString(args: ToolArgs, key: string) {
  const value = args[key];
  if (typeof value === 'string' && value.trim()) return value.trim();
  throw new Error(`${key} is required`);
}

function buildPath(baseUrl: string, pathname: string, args: ToolArgs, keys: string[]) {
  const url = new URL(pathname, baseUrl);
  for (const key of keys) {
    const value = args[key];
    if (value === undefined || value === null || value === '') continue;
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') continue;
    url.searchParams.set(key, String(value));
  }
  return `${url.pathname}${url.search}`;
}

async function fetchPublicApi(baseUrl: string, authorization: string, path: string) {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: { authorization },
    cache: 'no-store',
  });

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { raw: text };
    }
  }

  if (!response.ok) {
    throw new Error(`SignalSplash API request failed (${response.status}): ${text || response.statusText}`);
  }

  return payload;
}

async function callTool(baseUrl: string, authorization: string, name: string, args: ToolArgs) {
  switch (name) {
    case 'signalsplash_get_overview':
      assertString(args, 'appId');
      return fetchPublicApi(baseUrl, authorization, buildPath(baseUrl, '/api/public/v1/overview', args, ['appId', 'from', 'to', 'timezone']));
    case 'signalsplash_get_summary':
      assertString(args, 'appId');
      return fetchPublicApi(baseUrl, authorization, buildPath(baseUrl, '/api/public/v1/summary', args, ['appId', 'from', 'to']));
    case 'signalsplash_get_daily':
      assertString(args, 'appId');
      return fetchPublicApi(baseUrl, authorization, buildPath(baseUrl, '/api/public/v1/daily', args, ['appId', 'from', 'to']));
    case 'signalsplash_get_events':
      return fetchPublicApi(baseUrl, authorization, buildPath(baseUrl, '/api/public/v1/events', args, ['appId', 'type', 'from', 'to', 'limit', 'offset']));
    case 'signalsplash_get_users':
      assertString(args, 'appId');
      return fetchPublicApi(baseUrl, authorization, buildPath(baseUrl, '/api/public/v1/users', args, ['appId', 'from', 'to', 'search', 'limit', 'offset']));
    case 'signalsplash_get_sessions':
      assertString(args, 'appId');
      return fetchPublicApi(baseUrl, authorization, buildPath(baseUrl, '/api/public/v1/sessions', args, ['appId', 'from', 'to', 'limit', 'offset']));
    case 'signalsplash_get_activity_heatmap':
      assertString(args, 'appId');
      return fetchPublicApi(baseUrl, authorization, buildPath(baseUrl, '/api/public/v1/activity-heatmap', args, ['appId', 'from', 'to', 'timezone']));
    case 'signalsplash_get_funnel':
      assertString(args, 'appId');
      return fetchPublicApi(baseUrl, authorization, buildPath(baseUrl, '/api/public/v1/funnel', args, ['appId', 'from', 'to', 'limit']));
    case 'signalsplash_get_traffic_sources':
      assertString(args, 'appId');
      return fetchPublicApi(baseUrl, authorization, buildPath(baseUrl, '/api/public/v1/traffic-sources', args, ['appId', 'from', 'to']));
    case 'signalsplash_get_web_vitals':
      assertString(args, 'appId');
      return fetchPublicApi(baseUrl, authorization, buildPath(baseUrl, '/api/public/v1/web-vitals', args, ['appId', 'from', 'to']));
    case 'signalsplash_get_clickstream': {
      const sessionId = assertString(args, 'sessionId');
      return fetchPublicApi(baseUrl, authorization, buildPath(baseUrl, '/api/public/v1/clickstream', { sessionId }, ['sessionId']));
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

export function createSignalSplashMcpServer(params: {
  authorization: string;
  baseUrl: string;
}) {
  const server = new Server(
    { name: 'signalsplash-hosted-mcp', version: '0.1.0' },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const result = await callTool(
      params.baseUrl,
      params.authorization,
      request.params.name,
      (request.params.arguments ?? {}) as ToolArgs,
    );

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  });

  return server;
}

export { tools as signalSplashMcpTools };
