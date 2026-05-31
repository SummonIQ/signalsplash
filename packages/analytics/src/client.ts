/**
 * SignalSplash Analytics Client
 * Core analytics client with multi-provider support
 */

import type {
  AnalyticsConfig,
  AnalyticsEvent,
  CampaignContext,
  DeviceContext,
  EventContext,
  EventPropertyValue,
  EventType,
  PageContext,
  Session,
  UserTraits,
} from "./types";

const SDK_VERSION = "1.1.2";

declare const process:
  | {
      env?: Record<string, string | undefined>;
    }
  | undefined;
const SESSION_STORAGE_KEY = "applab_analytics_session";
const ANONYMOUS_ID_KEY = "applab_analytics_anonymous_id";
const FINGERPRINT_KEY = "applab_analytics_fingerprint";
const USER_ID_KEY = "applab_analytics_user_id";
const USER_TRAITS_KEY = "applab_analytics_user_traits";

function isLocalDevelopmentHost(hostname: string): boolean {
  return hostname === "localhost"
    || hostname === "127.0.0.1"
    || hostname === "0.0.0.0"
    || hostname === "::1"
    || hostname.endsWith(".localhost");
}

function resolveDefaultEndpoint(): string {
  const envEndpoint = process?.env?.NEXT_PUBLIC_ANALYTICS_ENDPOINT?.trim();
  if (envEndpoint) return envEndpoint;

  return process?.env?.NODE_ENV === "production"
    ? "https://api.signalsplash.com/api/events"
    : "/api/events";
}

const DEFAULT_ANALYTICS_ENDPOINT = resolveDefaultEndpoint();

/**
 * Generate a unique ID
 */
function generateId(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Simple hash function for fingerprinting
 */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  // Convert to hex and ensure positive
  const hex = Math.abs(hash).toString(16).padStart(8, "0");
  return hex;
}

/**
 * Generate a stable browser fingerprint for user identification
 * Uses only properties that remain constant across page refreshes
 * Avoids canvas/WebGL which can vary between renders
 */
function generateBrowserFingerprint(): string {
  if (typeof window === "undefined") return generateId();

  const components: string[] = [];

  // User agent - very stable
  components.push(navigator.userAgent);

  // Screen properties - stable
  components.push(`${window.screen.width}x${window.screen.height}`);
  components.push(`${window.screen.colorDepth}`);
  components.push(`${window.devicePixelRatio || 1}`);

  // Timezone - stable
  components.push(Intl.DateTimeFormat().resolvedOptions().timeZone);

  // Language - stable
  components.push(navigator.language);
  components.push((navigator.languages || []).join(","));

  // Platform - stable
  components.push(navigator.platform || "");

  // Hardware concurrency (CPU cores) - stable
  components.push(`${navigator.hardwareConcurrency || 0}`);

  // Device memory (if available) - stable
  components.push(
    `${(navigator as unknown as { deviceMemory?: number }).deviceMemory || 0}`,
  );

  // Touch support - stable
  components.push(`${navigator.maxTouchPoints || 0}`);

  // WebGL renderer info (stable, unlike canvas drawings)
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (gl && gl instanceof WebGLRenderingContext) {
      const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
      if (debugInfo) {
        components.push(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || "");
        components.push(
          gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || "",
        );
      }
    }
  } catch {
    // WebGL info not available
  }

  // Create a hash from all components
  const fingerprintString = components.join("|||");
  const hash1 = simpleHash(fingerprintString);
  const hash2 = simpleHash(fingerprintString.split("").reverse().join(""));
  const hash3 = simpleHash(hash1 + fingerprintString + hash2);

  return `fp-${hash1}-${hash2}-${hash3}`;
}

/**
 * Get or create anonymous ID using browser fingerprinting for stability
 * Once an anonymous ID is created, it's kept unless explicitly reset
 */
function getAnonymousId(): string {
  if (typeof window === "undefined") return generateId();

  // First, try to get the stored anonymous ID
  const storedAnonymousId = localStorage.getItem(ANONYMOUS_ID_KEY);

  // If we have a stored ID, always use it for consistency
  // This prevents ID changes even if fingerprint varies slightly
  if (storedAnonymousId) {
    return storedAnonymousId;
  }

  // No stored ID - generate new fingerprint-based ID
  const fingerprint = generateBrowserFingerprint();

  // Store the ID for future consistency
  localStorage.setItem(ANONYMOUS_ID_KEY, fingerprint);
  localStorage.setItem(FINGERPRINT_KEY, fingerprint);

  return fingerprint;
}

/**
 * Get OS from user agent
 */
function getOS(): string {
  if (typeof navigator === "undefined") return "Unknown";
  const ua = navigator.userAgent;
  if (/windows/i.test(ua)) return "Windows";
  if (/iphone|ipad|ipod/i.test(ua)) return "iOS";
  if (/android/i.test(ua)) return "Android";
  if (/macintosh|mac os x/i.test(ua)) return "macOS";
  if (/cros/i.test(ua)) return "ChromeOS";
  if (/linux/i.test(ua)) return "Linux";
  return "Other";
}

/**
 * Get device type from user agent and screen size
 */
function getDeviceType(): "mobile" | "tablet" | "desktop" {
  if (typeof window === "undefined") return "desktop";

  const ua = navigator.userAgent.toLowerCase();
  const isMobile = /iphone|ipod|android.*mobile|windows phone|blackberry/i.test(
    ua,
  );
  const isTablet = /ipad|android(?!.*mobile)|tablet/i.test(ua);

  if (isMobile) return "mobile";
  if (isTablet) return "tablet";

  // Also check screen size
  if (window.innerWidth < 768) return "mobile";
  if (window.innerWidth < 1024) return "tablet";

  return "desktop";
}

/**
 * Parse UTM parameters from URL
 */
function getUTMParams(): CampaignContext | undefined {
  if (typeof window === "undefined") return undefined;

  const params = new URLSearchParams(window.location.search);
  const source = params.get("utm_source");
  const medium = params.get("utm_medium");
  const campaign = params.get("utm_campaign");
  const term = params.get("utm_term");
  const content = params.get("utm_content");

  if (!source && !medium && !campaign) return undefined;

  return {
    source: source || undefined,
    medium: medium || undefined,
    campaign: campaign || undefined,
    term: term || undefined,
    content: content || undefined,
  };
}

/**
 * Read SEO-relevant metadata from the current document. Best-effort —
 * any individual lookup that fails is omitted rather than throwing.
 */
function getSeoContext() {
  if (typeof document === "undefined") return undefined;

  const meta = (selector: string): string | undefined => {
    try {
      const el = document.querySelector(selector) as HTMLMetaElement | null;
      const v = el?.getAttribute("content")?.trim();
      return v ? v : undefined;
    } catch {
      return undefined;
    }
  };

  const linkHref = (selector: string): string | undefined => {
    try {
      const el = document.querySelector(selector) as HTMLLinkElement | null;
      const v = el?.getAttribute("href")?.trim();
      return v ? v : undefined;
    } catch {
      return undefined;
    }
  };

  let h1Count = 0;
  let firstH1: string | undefined;
  try {
    const h1s = document.querySelectorAll("h1");
    h1Count = h1s.length;
    firstH1 = h1s[0]?.textContent?.trim().slice(0, 200) || undefined;
  } catch {}

  let imgCount = 0;
  let imgMissingAlt = 0;
  try {
    const imgs = document.querySelectorAll("img");
    imgCount = imgs.length;
    imgs.forEach((img) => {
      if (!img.getAttribute("alt")?.trim()) imgMissingAlt++;
    });
  } catch {}

  let internalLinks = 0;
  let externalLinks = 0;
  try {
    const host = window.location.host;
    document.querySelectorAll("a[href]").forEach((a) => {
      const href = a.getAttribute("href") || "";
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      try {
        const u = new URL(href, window.location.origin);
        if (u.host === host) internalLinks++;
        else externalLinks++;
      } catch {
        internalLinks++;
      }
    });
  } catch {}

  let wordCount: number | undefined;
  try {
    const text = (document.body?.innerText || "").trim();
    wordCount = text ? text.split(/\s+/).length : 0;
  } catch {}

  const structuredDataTypes: string[] = [];
  try {
    document
      .querySelectorAll('script[type="application/ld+json"]')
      .forEach((node) => {
        try {
          const parsed = JSON.parse(node.textContent || "null");
          const list = Array.isArray(parsed) ? parsed : [parsed];
          for (const item of list) {
            const t = item?.["@type"];
            if (typeof t === "string") structuredDataTypes.push(t);
            else if (Array.isArray(t)) structuredDataTypes.push(...t.filter((x) => typeof x === "string"));
          }
        } catch {}
      });
  } catch {}

  const og = {
    title: meta('meta[property="og:title"]'),
    description: meta('meta[property="og:description"]'),
    image: meta('meta[property="og:image"]'),
    type: meta('meta[property="og:type"]'),
    siteName: meta('meta[property="og:site_name"]'),
    url: meta('meta[property="og:url"]'),
  };
  const twitter = {
    card: meta('meta[name="twitter:card"]'),
    title: meta('meta[name="twitter:title"]'),
    description: meta('meta[name="twitter:description"]'),
    image: meta('meta[name="twitter:image"]'),
    site: meta('meta[name="twitter:site"]'),
  };

  let charset: string | undefined;
  try {
    charset =
      document.querySelector("meta[charset]")?.getAttribute("charset") ||
      undefined;
  } catch {}

  let lang: string | undefined;
  try {
    lang = document.documentElement.getAttribute("lang") || undefined;
  } catch {}

  return {
    description: meta('meta[name="description"]'),
    canonical: linkHref('link[rel="canonical"]'),
    robots: meta('meta[name="robots"]'),
    lang,
    charset,
    viewport: meta('meta[name="viewport"]'),
    themeColor: meta('meta[name="theme-color"]'),
    h1Count,
    firstH1,
    imgCount,
    imgMissingAlt,
    internalLinks,
    externalLinks,
    wordCount,
    hasStructuredData: structuredDataTypes.length > 0,
    structuredDataTypes: structuredDataTypes.length ? Array.from(new Set(structuredDataTypes)) : undefined,
    og: Object.values(og).some(Boolean) ? og : undefined,
    twitter: Object.values(twitter).some(Boolean) ? twitter : undefined,
  };
}

/**
 * Get page context
 */
function getPageContext(includeSeo = false): PageContext {
  if (typeof window === "undefined") {
    return {
      url: "",
      path: "",
      title: "",
      referrer: "",
      search: "",
      hash: "",
      host: "",
    };
  }

  return {
    url: window.location.href,
    path: window.location.pathname,
    title: document.title,
    referrer: document.referrer,
    search: window.location.search,
    hash: window.location.hash,
    host: window.location.host,
    seo: includeSeo ? getSeoContext() : undefined,
  };
}

/**
 * Get device context
 */
function getDeviceContext(): DeviceContext {
  if (typeof window === "undefined") {
    return {
      screenWidth: 0,
      screenHeight: 0,
      viewportWidth: 0,
      viewportHeight: 0,
      devicePixelRatio: 1,
      deviceType: "desktop",
      language: "en",
      timezone: "UTC",
      touchEnabled: false,
    };
  }

  return {
    screenWidth: window.screen.width,
    screenHeight: window.screen.height,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio || 1,
    deviceType: getDeviceType(),
    language: navigator.language || "en",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    touchEnabled: "ontouchstart" in window || navigator.maxTouchPoints > 0,
    os: getOS(),
    connection:
      (navigator as unknown as { connection?: { effectiveType?: string } })
        .connection?.effectiveType ?? undefined,
  };
}

/**
 * Get full event context
 */
function getEventContext(includeSeo = false): EventContext {
  return {
    page: getPageContext(includeSeo),
    device: getDeviceContext(),
    campaign: getUTMParams(),
    userAgent:
      typeof navigator !== "undefined" ? navigator.userAgent : undefined,
    sdkVersion: SDK_VERSION,
  };
}

/**
 * SignalSplash Analytics Client Class
 */
export class AnalyticsClient {
  private config: Required<AnalyticsConfig>;
  private queue: AnalyticsEvent[] = [];
  private isProcessing = false;
  private session: Session | null = null;
  private userId: string | null = null;
  private userTraits: UserTraits | null = null;
  private lastPagePath: string | null = null;
  private lastPageTime: number | null = null;
  private flushInterval: ReturnType<typeof setInterval> | null = null;
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private visibilityHandler: (() => void) | null = null;
  private clickHandler: ((e: MouseEvent) => void) | null = null;
  private activityHandlers: Array<{ event: string; handler: () => void }> = [];
  private lastUserActivityAt: number = 0;

  constructor(config: AnalyticsConfig) {
    this.config = {
      enabled: true,
      debug: false,
      respectDoNotTrack: true,
      endpoint: DEFAULT_ANALYTICS_ENDPOINT,
      trackPageViews: true,
      trackWebVitals: true,
      trackClicks: true,
      sessionTimeout: 30,
      provider: { provider: "applab" },
      ...config,
    };

    if (typeof window !== "undefined") {
      this.initialize();
    }
  }

  /**
   * Initialize the analytics client
   */
  private initialize(): void {
    if (isLocalDevelopmentHost(window.location.hostname)) {
      this.config.enabled = false;
      this.log("Analytics disabled on local development host", window.location.hostname);
      return;
    }

    // Check Do Not Track
    if (this.config.respectDoNotTrack && navigator.doNotTrack === "1") {
      this.config.enabled = false;
      this.log("Analytics disabled due to Do Not Track");
      return;
    }

    // Load persisted user ID and traits
    this.userId = localStorage.getItem(USER_ID_KEY);
    const storedTraits = localStorage.getItem(USER_TRAITS_KEY);
    if (storedTraits) {
      try {
        this.userTraits = JSON.parse(storedTraits);
      } catch {
        // Ignore parse errors
      }
    }

    // Initialize session
    this.initializeSession();

    // Set up flush interval
    this.flushInterval = setInterval(() => this.flush(), 5000);

    // Track real user activity (mouse, keyboard, touch, scroll). Only these
    // refresh `lastUserActivityAt`; passive timers like heartbeats do not.
    this.lastUserActivityAt = Date.now();
    const markActivity = () => {
      this.lastUserActivityAt = Date.now();
    };
    const activityEvents = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
      "wheel",
    ];
    for (const ev of activityEvents) {
      window.addEventListener(ev, markActivity, { passive: true });
      this.activityHandlers.push({ event: ev, handler: markActivity });
    }

    // Heartbeat every 30s — only fires if there was real user activity since
    // the last heartbeat. This prevents idle background tabs from inflating
    // session duration or keeping sessions "alive" forever.
    this.heartbeatInterval = setInterval(() => {
      const idleFor = Date.now() - this.lastUserActivityAt;
      if (idleFor > 30000) return;
      this.trackEvent("session_heartbeat", "session_heartbeat", {
        path: getPageContext().path,
      });
    }, 30000);

    // Set up visibility change handler
    this.visibilityHandler = () => {
      if (document.visibilityState === "hidden") {
        this.flush();
      }
    };
    document.addEventListener("visibilitychange", this.visibilityHandler);

    // Flush on page unload
    window.addEventListener("beforeunload", () => this.flush());

    // Auto-track link clicks for clickstream
    if (this.config.trackClicks) {
      this.clickHandler = (e: MouseEvent) => {
        const target = (e.target as HTMLElement)?.closest("a, button, [data-track]");
        if (!target) return;
        const href = (target as HTMLAnchorElement).href;
        const text = (target.textContent ?? "").trim().slice(0, 100);
        const tag = target.tagName.toLowerCase();
        this.trackEvent("click", "click", {
          tag,
          href: href || undefined,
          text: text || undefined,
          path: getPageContext().path,
        });
      };
      document.addEventListener("click", this.clickHandler, { passive: true });
    }

    this.log("Analytics initialized");
  }

  /**
   * Initialize or restore session
   */
  private initializeSession(): void {
    const stored = sessionStorage.getItem(SESSION_STORAGE_KEY);
    const now = Date.now();

    if (stored) {
      try {
        const session = JSON.parse(stored) as Session;
        const timeout = this.config.sessionTimeout * 60 * 1000;

        // Check if session is still valid
        if (now - session.lastActivityAt < timeout) {
          this.session = {
            ...session,
            lastActivityAt: now,
            isNew: false,
          };
          this.saveSession();
          this.log("Session restored", this.session.id);
          return;
        }
      } catch {
        // Ignore parse errors
      }
    }

    // Create new session
    this.session = {
      id: generateId(),
      startedAt: now,
      lastActivityAt: now,
      pageViews: 0,
      isNew: true,
      entryPage: window.location.pathname,
      entryReferrer: document.referrer,
    };
    this.saveSession();

    // Track session start
    this.trackEvent("session_start", "session_start", {
      entryPage: this.session.entryPage,
      entryReferrer: this.session.entryReferrer,
    });

    this.log("New session started", this.session.id);
  }

  /**
   * Save session to storage
   */
  private saveSession(): void {
    if (this.session) {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(this.session));
    }
  }

  /**
   * Update session activity
   */
  private updateSession(): void {
    if (this.session) {
      this.session.lastActivityAt = Date.now();
      this.saveSession();
    }
  }

  /**
   * Log debug messages
   */
  private log(message: string, ...args: unknown[]): void {
    if (this.config.debug) {
      console.log(`[SignalSplash Analytics] ${message}`, ...args);
    }
  }

  /**
   * Track a generic event
   */
  private trackEvent(
    name: string,
    type: EventType,
    properties?: Record<string, EventPropertyValue>,
  ): void {
    if (!this.config.enabled) return;

    this.updateSession();

    const event: AnalyticsEvent = {
      id: generateId(),
      appId: this.config.appId,
      sessionId: this.session?.id || generateId(),
      anonymousId: getAnonymousId(),
      userId: this.userId || undefined,
      name,
      type,
      properties,
      timestamp: Date.now(),
      context: getEventContext(type === "pageview"),
    };

    this.queue.push(event);
    this.log("Event tracked", name, properties);

    // Flush immediately for important events
    if (type === "identify" || this.queue.length >= 10) {
      this.flush();
    }
  }

  /**
   * Track a page view
   */
  public pageView(properties?: Record<string, EventPropertyValue>): void {
    if (!this.config.enabled) return;

    const now = Date.now();
    const pageContext = getPageContext();

    // Calculate previous page duration
    let previousPageDuration: number | undefined;
    if (this.lastPagePath && this.lastPageTime) {
      previousPageDuration = now - this.lastPageTime;
    }

    // Update session page views
    if (this.session) {
      this.session.pageViews += 1;
      this.saveSession();
    }

    // Track the page view
    this.trackEvent("pageview", "pageview", {
      ...properties,
      previousPageDuration,
      path: pageContext.path,
      title: pageContext.title,
      referrer: pageContext.referrer,
    });

    // Update tracking state
    this.lastPagePath = pageContext.path;
    this.lastPageTime = now;
  }

  /**
   * Track a custom event
   */
  public track(
    name: string,
    properties?: Record<string, EventPropertyValue>,
  ): void {
    this.trackEvent(name, "track", properties);
  }

  /**
   * Identify a user
   */
  public identify(userId: string, traits?: UserTraits): void {
    if (!this.config.enabled) return;

    this.userId = userId;
    this.userTraits = traits || null;

    // Persist
    localStorage.setItem(USER_ID_KEY, userId);
    if (traits) {
      localStorage.setItem(USER_TRAITS_KEY, JSON.stringify(traits));
    }

    this.trackEvent("identify", "identify", {
      userId,
      ...traits,
    });

    this.log("User identified", userId);
  }

  /**
   * Reset user identification
   */
  public reset(): void {
    this.userId = null;
    this.userTraits = null;
    localStorage.removeItem(USER_ID_KEY);
    localStorage.removeItem(USER_TRAITS_KEY);
    localStorage.removeItem(ANONYMOUS_ID_KEY);
    this.log("User reset");
  }

  /**
   * Track web vitals
   */
  public trackWebVital(
    metric: "LCP" | "FID" | "CLS" | "FCP" | "TTFB" | "INP",
    value: number,
    rating: "good" | "needs-improvement" | "poor",
  ): void {
    if (!this.config.enabled || !this.config.trackWebVitals) return;

    this.trackEvent("web_vital", "web_vital", {
      metric,
      value,
      rating,
    });
  }

  /**
   * Flush the event queue
   */
  public async flush(): Promise<void> {
    if (this.isProcessing || this.queue.length === 0) return;

    this.isProcessing = true;
    const events = [...this.queue];
    this.queue = [];

    try {
      const provider = this.config.provider;

      if (provider.provider === "applab") {
        await this.sendToSignalSplash(events);
      } else if (provider.provider === "posthog") {
        await this.sendToPostHog(events);
      }
      // Vercel Analytics uses its own SDK, events are tracked separately

      this.log(`Flushed ${events.length} events`);
    } catch (error) {
      console.error("[SignalSplash Analytics] Failed to send events:", error);
      // Put events back in queue for retry
      this.queue.unshift(...events);
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Send events to SignalSplash endpoint
   */
  private async sendToSignalSplash(events: AnalyticsEvent[]): Promise<void> {
    const endpoint =
      this.config.provider.provider === "applab" &&
      this.config.provider.endpoint
        ? this.config.provider.endpoint
        : this.config.endpoint;

    if (!endpoint) {
      this.log("No analytics endpoint configured, skipping");
      return;
    }

    try {
      await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          appId: this.config.appId,
          events,
        }),
        keepalive: true,
      });
    } catch {
      // Silently fail - analytics should never block the app
      this.log("Analytics endpoint unavailable");
    }
  }

  /**
   * Send events to PostHog
   */
  private async sendToPostHog(events: AnalyticsEvent[]): Promise<void> {
    const provider = this.config.provider;
    if (provider.provider !== "posthog") return;

    const apiHost = provider.apiHost || "https://app.posthog.com";

    for (const event of events) {
      await fetch(`${apiHost}/capture/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          api_key: provider.apiKey,
          event: event.name,
          distinct_id: event.userId || event.anonymousId,
          properties: {
            ...event.properties,
            $current_url: event.context.page.url,
            $pathname: event.context.page.path,
            $referrer: event.context.page.referrer,
            $device_type: event.context.device.deviceType,
            $screen_width: event.context.device.screenWidth,
            $screen_height: event.context.device.screenHeight,
          },
          timestamp: new Date(event.timestamp || Date.now()).toISOString(),
        }),
        keepalive: true,
      });
    }
  }

  /**
   * Destroy the client and clean up
   */
  public destroy(): void {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    if (this.visibilityHandler) {
      document.removeEventListener("visibilitychange", this.visibilityHandler);
      this.visibilityHandler = null;
    }
    if (this.clickHandler) {
      document.removeEventListener("click", this.clickHandler);
      this.clickHandler = null;
    }
    for (const { event, handler } of this.activityHandlers) {
      window.removeEventListener(event, handler);
    }
    this.activityHandlers = [];
    this.flush();
    this.log("Analytics destroyed");
  }

  /**
   * Get current session
   */
  public getSession(): Session | null {
    return this.session;
  }

  /**
   * Get anonymous ID
   */
  public getAnonymousId(): string {
    return getAnonymousId();
  }

  /**
   * Get user ID
   */
  public getUserId(): string | null {
    return this.userId;
  }
}

// Singleton instance
let instance: AnalyticsClient | null = null;

/**
 * Initialize analytics
 */
export function initAnalytics(config: AnalyticsConfig): AnalyticsClient {
  if (instance) {
    instance.destroy();
  }
  instance = new AnalyticsClient(config);
  return instance;
}

/**
 * Get analytics instance
 */
export function getAnalytics(): AnalyticsClient | null {
  return instance;
}

/**
 * Track a page view
 */
export function pageView(
  properties?: Record<string, EventPropertyValue>,
): void {
  instance?.pageView(properties);
}

/**
 * Track a custom event
 */
export function track(
  name: string,
  properties?: Record<string, EventPropertyValue>,
): void {
  instance?.track(name, properties);
}

/**
 * Identify a user
 */
export function identify(userId: string, traits?: UserTraits): void {
  instance?.identify(userId, traits);
}

/**
 * Reset user identification
 */
export function reset(): void {
  instance?.reset();
}
