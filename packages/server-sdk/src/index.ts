export interface SignalSplashServerSdkConfig {
  apiKey: string;
  baseUrl?: string;
  fetch?: typeof fetch;
}

export interface TimeRangeParams {
  appId: string;
  from?: number;
  to?: number;
}

export interface PaginationParams {
  limit?: number;
  offset?: number;
}

export interface SearchUsersParams extends TimeRangeParams, PaginationParams {
  search?: string;
}

export interface EventParams extends TimeRangeParams, PaginationParams {
  type?: string;
}

export interface SummaryResponse {
  [key: string]: unknown;
}

export interface DailyPoint {
  date: string;
  [key: string]: string | number;
}

export interface SessionsResponse {
  sessions: Array<Record<string, unknown>>;
  total?: number;
}

export interface EventsResponse {
  events: Array<Record<string, unknown>>;
  total: number;
}

export interface UsersResponse {
  users: Array<Record<string, unknown>>;
  total: number;
}

export interface OverviewResponse {
  appId: string;
  range: {
    from: number | null;
    to: number | null;
    timezone: string;
  };
  summary: Record<string, unknown>;
  daily: DailyPoint[];
  activityHeatmap: Array<Record<string, unknown>>;
  eventFunnel: Array<Record<string, unknown>>;
  trafficSources: Record<string, unknown>;
  webVitals: Record<string, unknown>;
  recentSessions: Array<Record<string, unknown>>;
}

export interface TimezoneParams extends TimeRangeParams {
  timezone?: string;
}

export interface FunnelParams extends TimeRangeParams {
  limit?: number;
}

export interface ClickstreamParams {
  sessionId: string;
}

function withQuery<T extends object>(path: string, query: T) {
  const url = new URL(path, 'https://signalsplash.com');
  for (const [key, value] of Object.entries(query as Record<string, unknown>)) {
    if (value === undefined || value === null || value === '') continue;
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') continue;
    url.searchParams.set(key, String(value));
  }
  return `${url.pathname}${url.search}`;
}

export class SignalSplashServerSdk {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: SignalSplashServerSdkConfig) {
    if (!config.apiKey) {
      throw new Error('SignalSplashServerSdk requires an apiKey.');
    }

    this.apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl ?? 'https://signalsplash.com').replace(/\/$/, '');
    this.fetchImpl = config.fetch ?? fetch;
  }

  private async request<T>(path: string) {
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`SignalSplash API request failed (${response.status}): ${text}`);
    }

    return response.json() as Promise<T>;
  }

  summary(params: TimeRangeParams) {
    return this.request<SummaryResponse>(withQuery('/api/public/v1/summary', params));
  }

  daily(params: TimeRangeParams) {
    return this.request<DailyPoint[]>(withQuery('/api/public/v1/daily', params));
  }

  sessions(params: TimeRangeParams & PaginationParams = { appId: '' }) {
    return this.request<SessionsResponse>(withQuery('/api/public/v1/sessions', params));
  }

  events(params: EventParams) {
    return this.request<EventsResponse>(withQuery('/api/public/v1/events', params));
  }

  users(params: SearchUsersParams) {
    return this.request<UsersResponse>(withQuery('/api/public/v1/users', params));
  }

  overview(params: TimezoneParams) {
    return this.request<OverviewResponse>(withQuery('/api/public/v1/overview', params));
  }

  activityHeatmap(params: TimezoneParams) {
    return this.request<Array<Record<string, unknown>>>(
      withQuery('/api/public/v1/activity-heatmap', params),
    );
  }

  funnel(params: FunnelParams) {
    return this.request<Array<Record<string, unknown>>>(withQuery('/api/public/v1/funnel', params));
  }

  trafficSources(params: TimeRangeParams) {
    return this.request<Record<string, unknown>>(withQuery('/api/public/v1/traffic-sources', params));
  }

  webVitals(params: TimeRangeParams) {
    return this.request<Record<string, unknown>>(withQuery('/api/public/v1/web-vitals', params));
  }

  clickstream(params: ClickstreamParams) {
    return this.request<{ events: Array<Record<string, unknown>> }>(
      withQuery('/api/public/v1/clickstream', params),
    );
  }
}
