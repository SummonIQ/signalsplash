/**
 * SignalSplash Analytics Types
 * Comprehensive type definitions for the analytics system
 */

// ============================================
// Provider Configuration
// ============================================

export type AnalyticsProvider = "applab" | "vercel" | "posthog";

export interface SignalSplashProviderConfig {
  provider: "applab";
  endpoint?: string; // Defaults to /api/analytics
}

export interface VercelProviderConfig {
  provider: "vercel";
  // Vercel Analytics is auto-configured via @vercel/analytics
}

export interface PostHogProviderConfig {
  provider: "posthog";
  apiKey: string;
  apiHost?: string;
}

export type ProviderConfig =
  | SignalSplashProviderConfig
  | VercelProviderConfig
  | PostHogProviderConfig;

// ============================================
// Core Analytics Configuration
// ============================================

export interface AnalyticsConfig {
  /**
   * Unique identifier for your application
   */
  appId: string;

  /**
   * Provider configuration (defaults to SignalSplash)
   */
  provider?: ProviderConfig;

  /**
   * Enable/disable analytics collection
   */
  enabled?: boolean;

  /**
   * Enable debug logging
   */
  debug?: boolean;

  /**
   * Respect Do Not Track browser setting
   */
  respectDoNotTrack?: boolean;

  /**
   * Custom endpoint for SignalSplash provider
   */
  endpoint?: string;

  /**
   * Automatically track page views
   */
  trackPageViews?: boolean;

  /**
   * Automatically track web vitals
   */
  trackWebVitals?: boolean;

  /**
   * Track click events on elements with data-analytics attribute
   */
  trackClicks?: boolean;

  /**
   * Session timeout in minutes (default: 30)
   */
  sessionTimeout?: number;
}

// ============================================
// Event Types
// ============================================

export interface BaseEvent {
  /**
   * Event name
   */
  name: string;

  /**
   * Custom event properties
   */
  properties?: Record<string, EventPropertyValue>;

  /**
   * Timestamp (auto-generated if not provided)
   */
  timestamp?: number;
}

export type EventPropertyValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | EventPropertyValue[]
  | { [key: string]: EventPropertyValue };

export interface AnalyticsEvent extends BaseEvent {
  /**
   * Unique event ID
   */
  id: string;

  /**
   * Application ID
   */
  appId: string;

  /**
   * Session ID
   */
  sessionId: string;

  /**
   * Anonymous user ID
   */
  anonymousId: string;

  /**
   * Identified user ID (if set)
   */
  userId?: string;

  /**
   * Event type
   */
  type: EventType;

  /**
   * Context information
   */
  context: EventContext;
}

export type EventType =
  | "pageview"
  | "track"
  | "identify"
  | "session_start"
  | "session_end"
  | "session_heartbeat"
  | "web_vital"
  | "click";

// ============================================
// Event Context
// ============================================

export interface EventContext {
  /**
   * Page information
   */
  page: PageContext;

  /**
   * Device information
   */
  device: DeviceContext;

  /**
   * Location information (if available)
   */
  location?: LocationContext;

  /**
   * UTM parameters
   */
  campaign?: CampaignContext;

  /**
   * User agent string
   */
  userAgent?: string;

  /**
   * SDK version
   */
  sdkVersion: string;
}

export interface PageContext {
  /**
   * Full URL
   */
  url: string;

  /**
   * Page path
   */
  path: string;

  /**
   * Page title
   */
  title: string;

  /**
   * Referrer URL
   */
  referrer: string;

  /**
   * Search query string
   */
  search: string;

  /**
   * URL hash
   */
  hash: string;

  /**
   * Hostname
   */
  host: string;

  /**
   * SEO snapshot of the page (collected on page-view).
   * Optional so older SDKs continue to work.
   */
  seo?: SeoContext;
}

export interface SeoContext {
  description?: string;
  canonical?: string;
  robots?: string;
  lang?: string;
  charset?: string;
  viewport?: string;
  themeColor?: string;
  h1Count?: number;
  firstH1?: string;
  imgCount?: number;
  imgMissingAlt?: number;
  internalLinks?: number;
  externalLinks?: number;
  wordCount?: number;
  hasStructuredData?: boolean;
  structuredDataTypes?: string[];
  og?: {
    title?: string;
    description?: string;
    image?: string;
    type?: string;
    siteName?: string;
    url?: string;
  };
  twitter?: {
    card?: string;
    title?: string;
    description?: string;
    image?: string;
    site?: string;
  };
}

export interface DeviceContext {
  /**
   * Screen width
   */
  screenWidth: number;

  /**
   * Screen height
   */
  screenHeight: number;

  /**
   * Viewport width
   */
  viewportWidth: number;

  /**
   * Viewport height
   */
  viewportHeight: number;

  /**
   * Device pixel ratio
   */
  devicePixelRatio: number;

  /**
   * Device type
   */
  deviceType: "mobile" | "tablet" | "desktop";

  /**
   * Browser language
   */
  language: string;

  /**
   * Timezone
   */
  timezone: string;

  /**
   * Touch enabled
   */
  touchEnabled: boolean;

  /**
   * Operating system
   */
  os?: string;

  /**
   * Network connection type (e.g. 4g, wifi)
   */
  connection?: string;
}

export interface LocationContext {
  /**
   * Country code (ISO 3166-1 alpha-2)
   */
  country?: string;

  /**
   * Region/state
   */
  region?: string;

  /**
   * City
   */
  city?: string;

  /**
   * Latitude
   */
  latitude?: number;

  /**
   * Longitude
   */
  longitude?: number;
}

export interface CampaignContext {
  /**
   * UTM source
   */
  source?: string;

  /**
   * UTM medium
   */
  medium?: string;

  /**
   * UTM campaign
   */
  campaign?: string;

  /**
   * UTM term
   */
  term?: string;

  /**
   * UTM content
   */
  content?: string;
}

// ============================================
// Page View Events
// ============================================

export interface PageViewEvent extends Omit<AnalyticsEvent, "type"> {
  type: "pageview";
  properties: {
    /**
     * Duration on previous page (ms)
     */
    previousPageDuration?: number;

    /**
     * Page load time (ms)
     */
    loadTime?: number;
  };
}

// ============================================
// Web Vitals Events
// ============================================

export interface WebVitalEvent extends Omit<AnalyticsEvent, "type"> {
  type: "web_vital";
  properties: {
    /**
     * Web vital name (LCP, FID, CLS, FCP, TTFB)
     */
    metric: "LCP" | "FID" | "CLS" | "FCP" | "TTFB" | "INP";

    /**
     * Metric value
     */
    value: number;

    /**
     * Rating: good, needs-improvement, poor
     */
    rating: "good" | "needs-improvement" | "poor";

    /**
     * Navigation type
     */
    navigationType?: string;
  };
}

// ============================================
// Session Types
// ============================================

export interface Session {
  /**
   * Session ID
   */
  id: string;

  /**
   * Session start time
   */
  startedAt: number;

  /**
   * Last activity time
   */
  lastActivityAt: number;

  /**
   * Page view count
   */
  pageViews: number;

  /**
   * Is new session
   */
  isNew: boolean;

  /**
   * Entry page
   */
  entryPage: string;

  /**
   * Entry referrer
   */
  entryReferrer: string;
}

// ============================================
// User Identification
// ============================================

export interface UserTraits {
  /**
   * Email address
   */
  email?: string;

  /**
   * Display name
   */
  name?: string;

  /**
   * First name
   */
  firstName?: string;

  /**
   * Last name
   */
  lastName?: string;

  /**
   * Avatar URL
   */
  avatar?: string;

  /**
   * Company/organization
   */
  company?: string;

  /**
   * Created at timestamp
   */
  createdAt?: string | number;

  /**
   * Custom traits
   */
  [key: string]: EventPropertyValue;
}

// ============================================
// API Types
// ============================================

export interface TrackEventPayload {
  appId: string;
  events: AnalyticsEvent[];
}

export interface TrackEventResponse {
  success: boolean;
  count: number;
  error?: string;
}

// ============================================
// Dashboard Types
// ============================================

export interface AnalyticsSummary {
  totalPageViews: number;
  uniqueVisitors: number;
  totalSessions: number;
  averageSessionDuration: number;
  bounceRate: number;
  topPages: PageStats[];
  topReferrers: ReferrerStats[];
  topCountries: CountryStats[];
  deviceBreakdown: DeviceBreakdown;
  browserBreakdown: BrowserBreakdown;
}

export interface PageStats {
  path: string;
  title: string;
  views: number;
  uniqueViews: number;
  averageDuration: number;
  bounceRate: number;
}

export interface ReferrerStats {
  referrer: string;
  visits: number;
  percentage: number;
}

export interface CountryStats {
  country: string;
  countryCode: string;
  visits: number;
  percentage: number;
}

export interface DeviceBreakdown {
  mobile: number;
  tablet: number;
  desktop: number;
}

export interface BrowserBreakdown {
  chrome: number;
  firefox: number;
  safari: number;
  edge: number;
  other: number;
}

export interface TimeSeriesData {
  timestamp: number;
  pageViews: number;
  visitors: number;
  sessions: number;
}

// ============================================
// Query Types
// ============================================

export interface AnalyticsQuery {
  appId: string;
  dateRange: DateRange;
  filters?: QueryFilters;
  groupBy?: GroupBy;
}

export interface DateRange {
  from: Date | string;
  to: Date | string;
}

export interface QueryFilters {
  path?: string;
  country?: string;
  deviceType?: "mobile" | "tablet" | "desktop";
  browser?: string;
  referrer?: string;
}

export type GroupBy = "hour" | "day" | "week" | "month";
