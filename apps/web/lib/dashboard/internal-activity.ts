import { APPS } from './apps';

export const SIGNALSPLASH_APP_ID = 'signalsplash';

const INTERNAL_DASHBOARD_SLUGS = Array.from(new Set([
  'admin',
  'all',
  'signalsplash',
  ...APPS.map((app) => app.id),
]));

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const INTERNAL_DASHBOARD_PATH_REGEX =
  `^/(?:${INTERNAL_DASHBOARD_SLUGS.map(escapeRegex).join('|')})(?:$|[/?#])`;

export function isInternalDashboardPath(pathname: string | null) {
  return typeof pathname === 'string' && new RegExp(INTERNAL_DASHBOARD_PATH_REGEX).test(pathname);
}

function eventPathSql(alias: string) {
  return `COALESCE(${alias}.context->'page'->>'path', ${alias}.properties->>'path', ${alias}.properties->'page'->>'path', '')`;
}

export function excludeInternalSignalSplashEventSql(alias: string, regexParam: string) {
  return `NOT (${alias}."appId" = '${SIGNALSPLASH_APP_ID}' AND ${eventPathSql(alias)} ~ ${regexParam})`;
}

export function excludeInternalSignalSplashSessionSql(alias: string, regexParam: string) {
  return `NOT (
    ${alias}."appId" = '${SIGNALSPLASH_APP_ID}'
    AND EXISTS (
      SELECT 1
      FROM analytics_events _signalsplash_internal_event
      WHERE _signalsplash_internal_event."sessionId" = ${alias}.id
        AND _signalsplash_internal_event."appId" = '${SIGNALSPLASH_APP_ID}'
        AND ${eventPathSql('_signalsplash_internal_event')} ~ ${regexParam}
    )
  )`;
}
