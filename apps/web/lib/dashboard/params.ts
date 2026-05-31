import type { AppConfig, Timeframe } from './apps';
import { APPS, ALL_APPS, ALL_APPS_ID } from './apps';

/** URL slug used for the all-apps view (cleaner than the internal __all__ id). */
export const ALL_APPS_SLUG = 'all';

export function parseAppParam(param: string | undefined): AppConfig {
  if (!param || param === ALL_APPS_ID || param === ALL_APPS_SLUG) return APPS[0];
  return APPS.find((a) => a.id === param) ?? APPS[0];
}

export function parseAllAppParam(param: string | undefined): AppConfig {
  if (param === ALL_APPS_ID || param === ALL_APPS_SLUG) return ALL_APPS;
  if (!param) return APPS[0];
  return APPS.find((a) => a.id === param) ?? APPS[0];
}

/** Convert an internal app id to the URL slug used in route segments. */
export function appToSlug(appId: string): string {
  return appId === ALL_APPS_ID ? ALL_APPS_SLUG : appId;
}

/** Convert a URL slug back to the internal app id. */
export function slugToApp(slug: string): string {
  return slug === ALL_APPS_SLUG ? ALL_APPS_ID : slug;
}

/** Check whether a path's first segment is a known app slug. */
export function isAppSlug(slug: string): boolean {
  if (slug === ALL_APPS_SLUG) return true;
  return APPS.some((a) => a.id === slug);
}

export function parseTimeframeParam(param: string | undefined, fallback: Timeframe = '7d'): Timeframe {
  const valid: Timeframe[] = ['15m', '1h', 'today', '1d', '7d', '30d', 'all'];
  return valid.includes(param as Timeframe) ? (param as Timeframe) : fallback;
}

export function timeframeToRange(tf: Timeframe): { from?: number; to?: number } {
  const now = Date.now();
  if (tf === '15m') return { from: now - 15 * 60_000, to: now };
  if (tf === '1h') return { from: now - 60 * 60_000, to: now };
  if (tf === 'today') return { from: new Date().setHours(0, 0, 0, 0), to: now };
  if (tf === '1d') return { from: now - 86400000, to: now };
  if (tf === '7d') return { from: now - 7 * 86400000, to: now };
  if (tf === '30d') return { from: now - 30 * 86400000, to: now };
  return {};
}
