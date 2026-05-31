/**
 * Analytics Storage Layer
 *
 * In-memory storage with persistence to file for development.
 * In production, this would be replaced with a proper database (PostgreSQL, ClickHouse, etc.)
 */

import { promises as fs } from 'fs';
import path from 'path';

// Types
export interface AnalyticsEvent {
  id: string;
  appId: string;
  sessionId: string;
  anonymousId: string;
  userId?: string;
  name: string;
  type: string;
  properties?: Record<string, unknown>;
  timestamp: number;
  receivedAt: number;
  context: {
    page: {
      url: string;
      path: string;
      title: string;
      referrer: string;
      search: string;
      hash: string;
      host: string;
    };
    device: {
      screenWidth: number;
      screenHeight: number;
      viewportWidth: number;
      viewportHeight: number;
      devicePixelRatio: number;
      deviceType: 'mobile' | 'tablet' | 'desktop';
      language: string;
      timezone: string;
      touchEnabled: boolean;
    };
    campaign?: {
      source?: string;
      medium?: string;
      campaign?: string;
      term?: string;
      content?: string;
    };
    location?: {
      country?: string;
      region?: string;
      city?: string;
    };
    userAgent?: string;
    sdkVersion: string;
  };
}

export interface Session {
  id: string;
  appId: string;
  anonymousId: string;
  userId?: string;
  startedAt: number;
  lastActivityAt: number;
  pageViews: number;
  entryPage: string;
  entryReferrer: string;
  exitPage?: string;
  duration?: number;
  country?: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
  browser?: string;
}

export class AnalyticsStorage {
  private events: AnalyticsEvent[] = [];
  private sessions: Map<string, Session> = new Map();
  private saveDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private initialized = false;
  private dataFilePath: string;

  constructor(dataFilePath?: string) {
    this.dataFilePath = dataFilePath || path.join(process.cwd(), '.analytics-data.json');
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      const data = await fs.readFile(this.dataFilePath, 'utf-8');
      const parsed = JSON.parse(data);
      this.events = parsed.events || [];
      this.sessions = new Map(Object.entries(parsed.sessions || {}));
      console.log(`[Analytics Storage] Loaded ${this.events.length} events`);
    } catch {
      // File doesn't exist or is invalid, start fresh
      console.log('[Analytics Storage] Starting with empty storage');
    }

    this.initialized = true;
  }

  private async save(): Promise<void> {
    // Debounce saves
    if (this.saveDebounceTimer) {
      clearTimeout(this.saveDebounceTimer);
    }

    this.saveDebounceTimer = setTimeout(async () => {
      try {
        const data = {
          events: this.events,
          sessions: Object.fromEntries(this.sessions),
        };
        await fs.writeFile(this.dataFilePath, JSON.stringify(data, null, 2));
      } catch (error) {
        console.error('[Analytics Storage] Failed to save:', error);
      }
    }, 1000);
  }

  // Parse user agent to get browser
  private getBrowser(userAgent?: string): string {
    if (!userAgent) return 'unknown';

    if (userAgent.includes('Firefox')) return 'firefox';
    if (userAgent.includes('Edg')) return 'edge';
    if (userAgent.includes('Chrome')) return 'chrome';
    if (userAgent.includes('Safari')) return 'safari';
    return 'other';
  }

  async addEvents(appId: string, events: AnalyticsEvent[]): Promise<void> {
    await this.initialize();

    const now = Date.now();

    for (const event of events) {
      // Add received timestamp
      const processedEvent: AnalyticsEvent = {
        ...event,
        appId,
        receivedAt: now,
      };

      this.events.push(processedEvent);

      // Update session
      const sessionId = event.sessionId;
      let session = this.sessions.get(sessionId);

      if (!session) {
        session = {
          id: sessionId,
          appId,
          anonymousId: event.anonymousId,
          userId: event.userId,
          startedAt: event.timestamp,
          lastActivityAt: event.timestamp,
          pageViews: 0,
          entryPage: event.context.page.path,
          entryReferrer: event.context.page.referrer,
          deviceType: event.context.device.deviceType,
          country: event.context.location?.country,
          browser: this.getBrowser(event.context.userAgent),
        };
      }

      session.lastActivityAt = event.timestamp;
      session.exitPage = event.context.page.path;
      session.duration = session.lastActivityAt - session.startedAt;

      if (event.userId) {
        session.userId = event.userId;
      }

      if (event.type === 'pageview') {
        session.pageViews += 1;
      }

      this.sessions.set(sessionId, session);
    }

    await this.save();
  }

  async getEvents(options: {
    appId?: string;
    from?: number;
    to?: number;
    type?: string;
    path?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ events: AnalyticsEvent[]; total: number }> {
    await this.initialize();

    let filtered = options.appId
      ? this.events.filter(e => e.appId === options.appId)
      : [...this.events];

    if (options.from) {
      filtered = filtered.filter(e => e.timestamp >= options.from!);
    }

    if (options.to) {
      filtered = filtered.filter(e => e.timestamp <= options.to!);
    }

    if (options.type) {
      filtered = filtered.filter(e => e.type === options.type);
    }

    if (options.path) {
      filtered = filtered.filter(e => e.context.page.path === options.path);
    }

    // Sort by timestamp desc
    filtered.sort((a, b) => b.timestamp - a.timestamp);

    const total = filtered.length;
    const offset = options.offset || 0;
    const limit = options.limit || 100;

    return {
      events: filtered.slice(offset, offset + limit),
      total,
    };
  }

  async getSessions(options: {
    appId: string;
    from?: number;
    to?: number;
    limit?: number;
    offset?: number;
  }): Promise<{ sessions: Session[]; total: number }> {
    await this.initialize();

    let filtered = Array.from(this.sessions.values()).filter(s => s.appId === options.appId);

    if (options.from) {
      filtered = filtered.filter(s => s.startedAt >= options.from!);
    }

    if (options.to) {
      filtered = filtered.filter(s => s.startedAt <= options.to!);
    }

    // Sort by start time desc
    filtered.sort((a, b) => b.startedAt - a.startedAt);

    const total = filtered.length;
    const offset = options.offset || 0;
    const limit = options.limit || 100;

    return {
      sessions: filtered.slice(offset, offset + limit),
      total,
    };
  }

  async getSummary(options: { appId: string; from?: number; to?: number }): Promise<{
    totalPageViews: number;
    uniqueVisitors: number;
    totalSessions: number;
    averageSessionDuration: number;
    bounceRate: number;
    topPages: Array<{ path: string; views: number; uniqueViews: number }>;
    topReferrers: Array<{ referrer: string; visits: number }>;
    topCountries: Array<{ country: string; visits: number }>;
    deviceBreakdown: { mobile: number; tablet: number; desktop: number };
    browserBreakdown: Record<string, number>;
    eventsOverTime: Array<{ date: string; pageViews: number; visitors: number }>;
  }> {
    await this.initialize();

    const { events } = await this.getEvents({
      appId: options.appId,
      from: options.from,
      to: options.to,
      limit: 100000, // Get all events
    });

    const { sessions } = await this.getSessions({
      appId: options.appId,
      from: options.from,
      to: options.to,
      limit: 100000,
    });

    // Page views
    const pageViews = events.filter(e => e.type === 'pageview');
    const totalPageViews = pageViews.length;

    // Unique visitors (by anonymousId)
    const uniqueVisitors = new Set(events.map(e => e.anonymousId)).size;

    // Total sessions
    const totalSessions = sessions.length;

    // Average session duration
    const sessionsWithDuration = sessions.filter(s => s.duration && s.duration > 0);
    const averageSessionDuration =
      sessionsWithDuration.length > 0
        ? sessionsWithDuration.reduce((sum, s) => sum + (s.duration || 0), 0) /
          sessionsWithDuration.length
        : 0;

    // Bounce rate (sessions with only 1 page view)
    const bounceSessions = sessions.filter(s => s.pageViews <= 1);
    const bounceRate = totalSessions > 0 ? (bounceSessions.length / totalSessions) * 100 : 0;

    // Top pages
    const pageViewsByPath = new Map<string, { views: number; visitors: Set<string> }>();
    for (const event of pageViews) {
      const path = event.context.page.path;
      const current = pageViewsByPath.get(path) || { views: 0, visitors: new Set<string>() };
      current.views += 1;
      current.visitors.add(event.anonymousId);
      pageViewsByPath.set(path, current);
    }
    const topPages = Array.from(pageViewsByPath.entries())
      .map(([path, data]) => ({
        path,
        views: data.views,
        uniqueViews: data.visitors.size,
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 10);

    // Top referrers
    const referrerCounts = new Map<string, number>();
    for (const session of sessions) {
      if (session.entryReferrer) {
        try {
          const url = new URL(session.entryReferrer);
          const domain = url.hostname || 'Direct';
          referrerCounts.set(domain, (referrerCounts.get(domain) || 0) + 1);
        } catch {
          referrerCounts.set('Direct', (referrerCounts.get('Direct') || 0) + 1);
        }
      } else {
        referrerCounts.set('Direct', (referrerCounts.get('Direct') || 0) + 1);
      }
    }
    const topReferrers = Array.from(referrerCounts.entries())
      .map(([referrer, visits]) => ({ referrer, visits }))
      .sort((a, b) => b.visits - a.visits)
      .slice(0, 10);

    // Top countries
    const countryCounts = new Map<string, number>();
    for (const session of sessions) {
      const country = session.country || 'Unknown';
      countryCounts.set(country, (countryCounts.get(country) || 0) + 1);
    }
    const topCountries = Array.from(countryCounts.entries())
      .map(([country, visits]) => ({ country, visits }))
      .sort((a, b) => b.visits - a.visits)
      .slice(0, 10);

    // Device breakdown
    const deviceBreakdown = { mobile: 0, tablet: 0, desktop: 0 };
    for (const session of sessions) {
      deviceBreakdown[session.deviceType] += 1;
    }

    // Browser breakdown
    const browserBreakdown: Record<string, number> = {};
    for (const session of sessions) {
      const browser = session.browser || 'unknown';
      browserBreakdown[browser] = (browserBreakdown[browser] || 0) + 1;
    }

    // Events over time (by day)
    const eventsByDay = new Map<string, { pageViews: number; visitors: Set<string> }>();
    for (const event of pageViews) {
      const date = new Date(event.timestamp).toISOString().split('T')[0];
      const current = eventsByDay.get(date) || { pageViews: 0, visitors: new Set<string>() };
      current.pageViews += 1;
      current.visitors.add(event.anonymousId);
      eventsByDay.set(date, current);
    }
    const eventsOverTime = Array.from(eventsByDay.entries())
      .map(([date, data]) => ({
        date,
        pageViews: data.pageViews,
        visitors: data.visitors.size,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalPageViews,
      uniqueVisitors,
      totalSessions,
      averageSessionDuration,
      bounceRate,
      topPages,
      topReferrers,
      topCountries,
      deviceBreakdown,
      browserBreakdown,
      eventsOverTime,
    };
  }

  async getStatsByApp(options: { from?: number; to?: number }): Promise<{
    apps: Array<{
      appId: string;
      pageViews: number;
      uniqueVisitors: number;
      sessions: number;
      events: number;
    }>;
  }> {
    await this.initialize();

    // Filter events by time range
    let filtered = [...this.events];
    if (options.from) {
      filtered = filtered.filter(e => e.timestamp >= options.from!);
    }
    if (options.to) {
      filtered = filtered.filter(e => e.timestamp <= options.to!);
    }

    // Group by appId
    const appStats = new Map<string, {
      pageViews: number;
      visitors: Set<string>;
      sessions: Set<string>;
      events: number;
    }>();

    for (const event of filtered) {
      const stats = appStats.get(event.appId) || {
        pageViews: 0,
        visitors: new Set<string>(),
        sessions: new Set<string>(),
        events: 0,
      };

      stats.events += 1;
      stats.visitors.add(event.anonymousId);
      stats.sessions.add(event.sessionId);

      if (event.type === 'pageview') {
        stats.pageViews += 1;
      }

      appStats.set(event.appId, stats);
    }

    // Convert to array
    const apps = Array.from(appStats.entries())
      .map(([appId, stats]) => ({
        appId,
        pageViews: stats.pageViews,
        uniqueVisitors: stats.visitors.size,
        sessions: stats.sessions.size,
        events: stats.events,
      }))
      .sort((a, b) => b.pageViews - a.pageViews);

    return { apps };
  }

  async clear(appId?: string): Promise<void> {
    if (appId) {
      this.events = this.events.filter(e => e.appId !== appId);
      for (const [id, session] of this.sessions) {
        if (session.appId === appId) {
          this.sessions.delete(id);
        }
      }
    } else {
      this.events = [];
      this.sessions.clear();
    }
    await this.save();
  }
}

// Export singleton instance
export const storage = new AnalyticsStorage();
