'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAnalytics } from '@summoniq/signalsplash-client-sdk/react';
import { closestCorners, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Activity, Eye, RotateCcw, Settings as SettingsIcon, TrendingUp, Users, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { AreaChart } from '@/components/charts/area-chart';
import { LineChart } from '@/components/charts/line-chart';
import { AISummaryWidget } from '@/components/dashboard/ai-summary-widget';
import { RealtimeFeedWidget } from '@/components/dashboard/realtime-feed-widget';
import { PieChart } from '@/components/charts/pie-chart';
import { RadialGauge } from '@/components/charts/radial-gauge';
import { Treemap } from '@/components/charts/treemap';
import { SearchQueriesWidget } from '@/components/dashboard/search-queries-widget';
import { APP_MAP, APPS, type AppConfig } from '@/lib/dashboard/apps';
import type { ActivityHeatmapPoint } from '@/lib/analytics/storage';
import { CountryFlag } from '@/components/country-flag';
import { ScrollShadow } from '@/components/scroll-shadow';
import NumberFlow from '@number-flow/react';

type Glow = 'cyan' | 'violet' | 'emerald' | 'amber' | 'rose' | 'blue' | 'teal' | 'pink';

export interface OverviewSummaryData {
  totalPageViews: number;
  uniqueVisitors: number;
  totalSessions: number;
  averageSessionDuration: number;
  bounceRate: number;
  topPages: Array<{ path: string; title: string | null; host?: string | null; views: number; uniqueViews: number }>;
  topReferrers: Array<{ referrer: string; visits: number }>;
  topCountries: Array<{ country: string; count: number; percentage: number }>;
  devices: Array<{ device_type: string; count: number }>;
  browserBreakdown: Record<string, number>;
  osBreakdown: Record<string, number>;
  topExitPages?: Array<{ path: string; exits: number }>;
  perApp?: Array<{ appId: string; totalPageViews: number; uniqueVisitors: number; totalSessions: number }>;
}

export interface OverviewComparisonData {
  totalPageViews: number;
  uniqueVisitors: number;
  totalSessions: number;
  averageSessionDuration: number;
}

interface OverviewDashboardProps {
  isAll: boolean;
  appId: string;
  appName: string;
  appDomains: string[];
  projectApps: AppConfig[];
  timeframeLabel: string;
  summary: OverviewSummaryData;
  previousPeriod: OverviewComparisonData | null;
  chartData: Array<{ date: string; views?: number; visitors?: number; total?: number } & Record<string, string | number | undefined>>;
  heatmapData: ActivityHeatmapPoint[];
  funnelData?: Array<{ name: string; count: number }>;
}

type WidgetId =
  | 'pageViews'
  | 'uniqueVisitors'
  | 'sessions'
  | 'avgDuration'
  | 'bounceRate'
  | 'pagesPerSession'
  | 'trafficTrend'
  | 'activityHeatmap'
  | 'deviceMix'
  | 'browserMix'
  | 'operatingSystems'
  | 'topPages'
  | 'topReferrers'
  | 'topCountries'
  | 'topExitPages'
  | 'projectShare'
  | 'eventFunnel'
  | 'bounceGauge'
  | 'hourlyTraffic'
  | 'searchQueries'
  | 'lineTrend'
  | 'aiSummary'
  | 'realtimeFeed';

type WidgetSize =
  | 'statTiny'    // 2/24
  | 'statSmall'   // 3/24
  | 'statWide'    // 4/24
  | 'col5'        // 5/24
  | 'quarter'     // 6/24
  | 'col7'        // 7/24
  | 'third'       // 8/24
  | 'col9'        // 9/24
  | 'fiveTwelfths' // 10/24
  | 'col11'       // 11/24
  | 'half'        // 12/24
  | 'col13'       // 13/24
  | 'sevenTwelfths' // 14/24
  | 'col15'       // 15/24
  | 'wide'        // 16/24
  | 'col17'       // 17/24
  | 'threeFourths' // 18/24
  | 'col19'       // 19/24
  | 'fiveSixths'  // 20/24
  | 'col21'       // 21/24
  | 'elevenTwelfths' // 22/24
  | 'col23'       // 23/24
  | 'full';       // 24/24

type MetricColor = 'cyan' | 'violet' | 'emerald' | 'amber' | 'rose' | 'blue';

const DEVICE_COLORS: Record<string, string> = {
  desktop: '#22d3ee',
  mobile: '#a78bfa',
  tablet: '#34d399',
};

const METRIC_ICON_COLOR: Record<MetricColor, string> = {
  cyan: 'text-cyan-400',
  violet: 'text-violet-400',
  emerald: 'text-emerald-400',
  amber: 'text-amber-400',
  rose: 'text-rose-400',
  blue: 'text-blue-400',
};

const METRIC_ICON_BG: Record<MetricColor, string> = {
  cyan: 'bg-cyan-400/10',
  violet: 'bg-violet-400/10',
  emerald: 'bg-emerald-400/10',
  amber: 'bg-amber-400/10',
  rose: 'bg-rose-400/10',
  blue: 'bg-blue-400/10',
};

const GLOW_LABEL_COLOR: Record<Glow, string> = {
  cyan: 'text-cyan-300',
  violet: 'text-violet-300',
  emerald: 'text-emerald-300',
  amber: 'text-amber-300',
  rose: 'text-rose-300',
  blue: 'text-blue-300',
  teal: 'text-teal-300',
  pink: 'text-pink-300',
};

const APP_LINE_COLORS: Record<string, string> = {
  signalsplash: '#22d3ee',
  budgetbloom: '#34d399',
  grabbatime: '#a78bfa',
  'gimme-job': '#fbbf24',
  maczen: '#fb7185',
  winzen: '#60a5fa',
  summoniq: '#f472b6',
  summonflow: '#f97316',
  bizfoo: '#84cc16',
};

const PIE_COLORS = [
  '#22d3ee', // cyan
  '#a78bfa', // violet
  '#34d399', // emerald
  '#fbbf24', // amber
  '#fb7185', // rose
  '#60a5fa', // blue
  '#f472b6', // pink
  '#f97316', // orange
  '#84cc16', // lime
  '#14b8a6', // teal
  '#eab308', // yellow
  '#c084fc', // purple
];

const DASHBOARD_WIDGET_ORDER_STORAGE_KEY = 'signalsplash.overview.widgets.order.v4';
const DASHBOARD_WIDGET_SIZE_STORAGE_KEY = 'signalsplash.overview.widgets.sizes.v4';
const DASHBOARD_WIDGET_ROW_STORAGE_KEY = 'signalsplash.overview.widgets.rows.v8';
const DASHBOARD_WIDGET_SETTINGS_STORAGE_KEY = 'signalsplash.overview.widgets.cardSettings.v1';

type CardChartType = 'line' | 'area' | 'bar';
type CardTimeframe = 'inherit' | '1d' | '7d' | '30d' | '90d';
type CardSettings = {
  hue?: Glow;
  chartType?: CardChartType;
  timeframe?: CardTimeframe;
};

const HUE_OPTIONS: Glow[] = ['cyan', 'violet', 'emerald', 'amber', 'rose', 'blue', 'pink', 'teal'];
const HUE_SWATCH: Record<Glow, string> = {
  cyan: 'bg-cyan-400',
  violet: 'bg-violet-400',
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
  blue: 'bg-blue-400',
  pink: 'bg-pink-400',
  teal: 'bg-teal-400',
};

// Visual layout (24-col grid, no dense flow). Each "row group" sums to 24 cols
// and uses matching row counts so widgets tile cleanly.
const WIDGET_ORDER: WidgetId[] = [
  // Row: 6 stat tiles × 4 cols = 24
  'pageViews',
  'uniqueVisitors',
  'sessions',
  'avgDuration',
  'bounceRate',
  'pagesPerSession',
  // Row: trafficTrend (per-project only) + lineTrend (15) + activityHeatmap (9)
  'trafficTrend',
  'lineTrend',
  'activityHeatmap',
  // Row: topPages (11) + topCountries (7) + bounceGauge (6) = 24
  'topPages',
  'topCountries',
  'bounceGauge',
  // Row: hourlyTraffic (10) + topReferrers (8) + operatingSystems (8) packed by dense flow
  'hourlyTraffic',
  'topReferrers',
  'operatingSystems',
  // Row: deviceMix (7) + browserMix (7) + searchQueries (9) = 23 (dense flow fills)
  'deviceMix',
  'browserMix',
  'searchQueries',
  // Row: topExitPages (9) + eventFunnel (11) + projectShare (11, isAll only)
  'topExitPages',
  'eventFunnel',
  'projectShare',
  // AI + realtime
  'aiSummary',
  'realtimeFeed',
];

const WIDGET_SIZE_COLS: Record<WidgetSize, number> = {
  statTiny: 2,
  statSmall: 3,
  statWide: 4,
  col5: 5,
  quarter: 6,
  col7: 7,
  third: 8,
  col9: 9,
  fiveTwelfths: 10,
  col11: 11,
  half: 12,
  col13: 13,
  sevenTwelfths: 14,
  col15: 15,
  wide: 16,
  col17: 17,
  threeFourths: 18,
  col19: 19,
  fiveSixths: 20,
  col21: 21,
  elevenTwelfths: 22,
  col23: 23,
  full: 24,
};

const WIDGET_SIZE_CLASS: Record<WidgetSize, string> = {
  statTiny: 'md:col-span-3 xl:col-span-2',
  statSmall: 'md:col-span-3 xl:col-span-3',
  statWide: 'md:col-span-6 xl:col-span-4',
  col5: 'md:col-span-6 xl:col-span-5',
  quarter: 'md:col-span-6 xl:col-span-6',
  col7: 'md:col-span-6 xl:col-span-7',
  third: 'md:col-span-6 xl:col-span-8',
  col9: 'md:col-span-6 xl:col-span-9',
  fiveTwelfths: 'md:col-span-6 xl:col-span-10',
  col11: 'md:col-span-12 xl:col-span-11',
  half: 'md:col-span-12 xl:col-span-12',
  col13: 'md:col-span-12 xl:col-span-13',
  sevenTwelfths: 'md:col-span-12 xl:col-span-14',
  col15: 'md:col-span-12 xl:col-span-15',
  wide: 'md:col-span-12 xl:col-span-16',
  col17: 'md:col-span-12 xl:col-span-17',
  threeFourths: 'md:col-span-12 xl:col-span-18',
  col19: 'md:col-span-12 xl:col-span-19',
  fiveSixths: 'md:col-span-12 xl:col-span-20',
  col21: 'md:col-span-12 xl:col-span-21',
  elevenTwelfths: 'md:col-span-12 xl:col-span-22',
  col23: 'md:col-span-12 xl:col-span-23',
  full: 'md:col-span-12 xl:col-span-24',
};

const ROW_PIXEL_HEIGHT = 12;
const MIN_ROWS = 4;
const MAX_ROWS = 60;

const WIDGET_SHADOW_CLASS: Record<WidgetSize, string> = {
  statTiny: 'shadow-[0_4px_10px_-4px_rgba(0,0,0,0.30)]',
  statSmall: 'shadow-[0_4px_10px_-4px_rgba(0,0,0,0.32)]',
  statWide: 'shadow-[0_4px_12px_-4px_rgba(0,0,0,0.34)]',
  col5: 'shadow-[0_6px_14px_-6px_rgba(0,0,0,0.36)]',
  quarter: 'shadow-[0_8px_18px_-8px_rgba(0,0,0,0.38)]',
  col7: 'shadow-[0_9px_20px_-9px_rgba(0,0,0,0.40)]',
  third: 'shadow-[0_10px_22px_-10px_rgba(0,0,0,0.42)]',
  col9: 'shadow-[0_11px_23px_-10px_rgba(0,0,0,0.43)]',
  fiveTwelfths: 'shadow-[0_12px_24px_-10px_rgba(0,0,0,0.44)]',
  col11: 'shadow-[0_13px_26px_-11px_rgba(0,0,0,0.46)]',
  half: 'shadow-[0_14px_28px_-12px_rgba(0,0,0,0.48)]',
  col13: 'shadow-[0_15px_29px_-12px_rgba(0,0,0,0.49)]',
  sevenTwelfths: 'shadow-[0_16px_30px_-12px_rgba(0,0,0,0.50)]',
  col15: 'shadow-[0_17px_32px_-13px_rgba(0,0,0,0.51)]',
  wide: 'shadow-[0_18px_34px_-14px_rgba(0,0,0,0.52)]',
  col17: 'shadow-[0_18px_34px_-14px_rgba(0,0,0,0.525)]',
  threeFourths: 'shadow-[0_18px_34px_-14px_rgba(0,0,0,0.53)]',
  col19: 'shadow-[0_19px_35px_-14px_rgba(0,0,0,0.54)]',
  fiveSixths: 'shadow-[0_19px_36px_-15px_rgba(0,0,0,0.55)]',
  col21: 'shadow-[0_20px_36px_-15px_rgba(0,0,0,0.55)]',
  elevenTwelfths: 'shadow-[0_20px_37px_-15px_rgba(0,0,0,0.55)]',
  col23: 'shadow-[0_20px_38px_-16px_rgba(0,0,0,0.56)]',
  full: 'shadow-[0_20px_38px_-16px_rgba(0,0,0,0.56)]',
};

const DEFAULT_SIZES: Record<WidgetId, WidgetSize> = {
  // stat tiles
  pageViews: 'statWide',
  uniqueVisitors: 'statWide',
  sessions: 'statWide',
  avgDuration: 'statWide',
  bounceRate: 'statWide',
  pagesPerSession: 'statWide',
  // traffic trend (hidden on isAll)
  trafficTrend: 'half',
  bounceGauge: 'quarter',
  activityHeatmap: 'col9',
  hourlyTraffic: 'fiveTwelfths',
  topPages: 'col11',
  topReferrers: 'third',
  topCountries: 'col7',
  deviceMix: 'col7',
  browserMix: 'col7',
  operatingSystems: 'third',
  topExitPages: 'col9',
  eventFunnel: 'col11',
  lineTrend: 'col15',
  searchQueries: 'col9',
  projectShare: 'col11',
  aiSummary: 'half',
  realtimeFeed: 'half',
};

const DEFAULT_ROWS: Record<WidgetId, number> = {
  // stat row
  pageViews: 4,
  uniqueVisitors: 4,
  sessions: 4,
  avgDuration: 4,
  bounceRate: 4,
  pagesPerSession: 4,
  trafficTrend: 19,
  bounceGauge: 13,
  activityHeatmap: 19,
  hourlyTraffic: 14,
  topPages: 20,
  topReferrers: 20,
  topCountries: 20,
  deviceMix: 15,
  browserMix: 15,
  operatingSystems: 13,
  topExitPages: 16,
  eventFunnel: 16,
  lineTrend: 19,
  searchQueries: 15,
  projectShare: 15,
  aiSummary: 14,
  realtimeFeed: 18,
};

const ALL_SIZES: WidgetSize[] = [
  'statTiny',
  'statSmall',
  'statWide',
  'col5',
  'quarter',
  'col7',
  'third',
  'col9',
  'fiveTwelfths',
  'col11',
  'half',
  'col13',
  'sevenTwelfths',
  'col15',
  'wide',
  'col17',
  'threeFourths',
  'col19',
  'fiveSixths',
  'col21',
  'elevenTwelfths',
  'col23',
  'full',
];

// Every widget may be resized to any column width. This lets users tile
// cards snugly against neighbours and fill gaps left by dense flow.
const ALLOWED_SIZES: Record<WidgetId, WidgetSize[]> = {
  pageViews: ALL_SIZES,
  uniqueVisitors: ALL_SIZES,
  sessions: ALL_SIZES,
  avgDuration: ALL_SIZES,
  bounceRate: ALL_SIZES,
  pagesPerSession: ALL_SIZES,
  trafficTrend: ALL_SIZES,
  activityHeatmap: ALL_SIZES,
  deviceMix: ALL_SIZES,
  browserMix: ALL_SIZES,
  operatingSystems: ALL_SIZES,
  topPages: ALL_SIZES,
  topReferrers: ALL_SIZES,
  topCountries: ALL_SIZES,
  topExitPages: ALL_SIZES,
  projectShare: ALL_SIZES,
  eventFunnel: ALL_SIZES,
  bounceGauge: ALL_SIZES,
  hourlyTraffic: ALL_SIZES,
  searchQueries: ALL_SIZES,
  lineTrend: ALL_SIZES,
  aiSummary: ALL_SIZES,
  realtimeFeed: ALL_SIZES,
};

function joinClasses(...classes: Array<string | undefined | false | null>) {
  return classes.filter(Boolean).join(' ');
}

function timeframeToCode(label: string): string {
  if (/today/i.test(label)) return '1d';
  if (/30/.test(label)) return '30d';
  if (/90/.test(label)) return '90d';
  if (/all/i.test(label)) return '90d';
  return '7d';
}

function formatDuration(ms: number) {
  if (!ms) return '—';
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function DurationNumberFlow({ ms }: { ms: number }) {
  if (!ms) return <span className="text-zinc-600">—</span>;
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) {
    return (
      <>
        <NumberFlow value={seconds} />
        <span className="text-zinc-500">s</span>
      </>
    );
  }
  const totalMinutes = Math.floor(seconds / 60);
  if (totalMinutes < 60) {
    const remainder = seconds % 60;
    return (
      <>
        <NumberFlow value={totalMinutes} />
        <span className="text-zinc-500">m</span>
        {remainder > 0 ? (
          <>
            {' '}
            <NumberFlow value={remainder} />
            <span className="text-zinc-500">s</span>
          </>
        ) : null}
      </>
    );
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutesRemainder = totalMinutes % 60;
  return (
    <>
      <NumberFlow value={hours} />
      <span className="text-zinc-500">h</span>
      {minutesRemainder > 0 ? (
        <>
          {' '}
          <NumberFlow value={minutesRemainder} />
          <span className="text-zinc-500">m</span>
        </>
      ) : null}
    </>
  );
}

function formatCompactDuration(ms: number) {
  if (!ms) return '—';
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return remainder === 0 ? `${minutes}m` : `${minutes}m ${remainder}s`;
}

function formatNumber(value: number) {
  return value.toLocaleString();
}

function formatPercentage(value: number) {
  return `${Math.round(value * 100)}%`;
}

function formatBreakdownLabel(value: string) {
  const normalized = value.trim();
  if (!normalized) return 'Unknown';

  const lower = normalized.toLowerCase();
  const knownLabels: Record<string, string> = {
    ios: 'iOS',
    ipados: 'iPadOS',
    macos: 'macOS',
    chrome: 'Chrome',
    firefox: 'Firefox',
    safari: 'Safari',
    edge: 'Edge',
    opera: 'Opera',
    android: 'Android',
    linux: 'Linux',
    windows: 'Windows',
    other: 'Other',
    unknown: 'Unknown',
  };

  if (knownLabels[lower]) return knownLabels[lower];

  return normalized
    .split(/[\s_-]+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function pctDelta(current: number, previous: number) {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
}

function normalizeHostLike(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return trimmed
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./i, '')
      .split('/')[0]
      .toLowerCase()
      .trim() || null;
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function OverviewDashboard({
  isAll,
  appId,
  appName,
  appDomains,
  projectApps,
  timeframeLabel,
  summary,
  previousPeriod,
  chartData,
  heatmapData,
  funnelData = [],
}: OverviewDashboardProps) {
  const availableWidgets = useMemo<WidgetId[]>(
    () =>
      WIDGET_ORDER.filter((id) => {
        if (id === 'projectShare') return isAll;
        if (id === 'trafficTrend') return !isAll;
        if (id === 'eventFunnel') return funnelData.length > 0;
        return true;
      }),
    [isAll, funnelData.length],
  );
  const availableWidgetSet = useMemo(() => new Set(availableWidgets), [availableWidgets]);
  const { track } = useAnalytics();
  const resizeTrackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingResizeIdRef = useRef<WidgetId | null>(null);
  const [widgetOrder, setWidgetOrder] = useState<WidgetId[]>(availableWidgets);
  const [widgetSizes, setWidgetSizes] = useState<Partial<Record<WidgetId, WidgetSize>>>({});
  const [heatmapMode, setHeatmapMode] = useState<'1h' | '3h'>('1h');
  const [widgetRows, setWidgetRows] = useState<Partial<Record<WidgetId, number>>>({});
  const [cardSettings, setCardSettings] = useState<Partial<Record<WidgetId, CardSettings>>>({});
  const [flippedCardId, setFlippedCardId] = useState<WidgetId | null>(null);
  const [annotations, setAnnotations] = useState<Array<{ id: string; date: string; label: string; color: string | null }>>([]);
  const [layoutLoaded, setLayoutLoaded] = useState(false);

  // Counts active drag + per-widget resize interactions. The grid-dot
  // overlay fades in whenever this is > 0 so users see snap targets
  // while moving or resizing a card.
  const [activeInteractionCount, setActiveInteractionCount] = useState(0);
  const incrementInteraction = useCallback(() => setActiveInteractionCount((c) => c + 1), []);
  const decrementInteraction = useCallback(() => setActiveInteractionCount((c) => Math.max(0, c - 1)), []);
  const gridContainerRef = useRef<HTMLDivElement>(null);

  // While an interaction is active, mirror the cursor to CSS variables
  // so the overlay's spotlight mask follows the pointer.
  useEffect(() => {
    if (activeInteractionCount === 0) return;
    const grid = gridContainerRef.current;
    if (!grid) return;
    const handler = (event: PointerEvent) => {
      const rect = grid.getBoundingClientRect();
      grid.style.setProperty('--grid-cursor-x', `${event.clientX - rect.left}px`);
      grid.style.setProperty('--grid-cursor-y', `${event.clientY - rect.top}px`);
    };
    window.addEventListener('pointermove', handler);
    return () => window.removeEventListener('pointermove', handler);
  }, [activeInteractionCount]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/annotations?appId=${encodeURIComponent(appId)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        const rows = (data.annotations ?? []) as Array<{ id: string; ts: number; label: string; color: string | null }>;
        setAnnotations(rows.map((r) => ({
          id: r.id,
          date: new Date(r.ts).toISOString().slice(0, 10),
          label: r.label,
          color: r.color,
        })));
      } catch {
        if (!cancelled) setAnnotations([]);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [appId]);

  const addAnnotation = useCallback(async () => {
    const label = window.prompt('Annotation label (e.g. "v2 deploy", "campaign launch"):');
    if (!label) return;
    const dateStr = window.prompt('Date (YYYY-MM-DD)?', new Date().toISOString().slice(0, 10));
    if (!dateStr) return;
    const ts = new Date(dateStr + 'T12:00:00').getTime();
    if (Number.isNaN(ts)) { window.alert('Invalid date'); return; }
    try {
      const res = await fetch('/api/annotations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId: appId === '__all__' ? '__all__' : appId, ts, label, color: '#fbbf24' }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const a = data.annotation;
      setAnnotations((curr) => [...curr, { id: a.id, date: new Date(a.ts).toISOString().slice(0, 10), label: a.label, color: a.color }]);
    } catch {}
  }, [appId]);

  useEffect(() => {
    return () => {
      if (resizeTrackTimerRef.current) {
        clearTimeout(resizeTrackTimerRef.current);
      }
    };
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    const rawOrder = window.localStorage.getItem(DASHBOARD_WIDGET_ORDER_STORAGE_KEY);
    const rawSizes = window.localStorage.getItem(DASHBOARD_WIDGET_SIZE_STORAGE_KEY);
    const rawRows = window.localStorage.getItem(DASHBOARD_WIDGET_ROW_STORAGE_KEY);

    if (rawOrder) {
      try {
        const parsed = JSON.parse(rawOrder) as WidgetId[];
        const deduped = parsed.filter((id, index) => availableWidgetSet.has(id) && parsed.indexOf(id) === index);
        const merged = [...deduped, ...availableWidgets.filter((id) => !deduped.includes(id))];
        setWidgetOrder(merged);
      } catch {
        setWidgetOrder(availableWidgets);
      }
    } else {
      setWidgetOrder(availableWidgets);
    }

    if (rawSizes) {
      try {
        const parsed = JSON.parse(rawSizes) as Partial<Record<WidgetId, WidgetSize>>;
        const next = Object.fromEntries(
          Object.entries(parsed).filter(([id, size]) =>
            availableWidgetSet.has(id as WidgetId) && size && ALLOWED_SIZES[id as WidgetId]?.includes(size as WidgetSize),
          ),
        ) as Partial<Record<WidgetId, WidgetSize>>;
        setWidgetSizes(next);
      } catch {
        setWidgetSizes({});
      }
    } else {
      setWidgetSizes({});
    }

    if (rawRows) {
      try {
        const parsed = JSON.parse(rawRows) as Partial<Record<WidgetId, number>>;
        const next = Object.fromEntries(
          Object.entries(parsed).filter(([id, rows]) =>
            availableWidgetSet.has(id as WidgetId) && typeof rows === 'number',
          ).map(([id, rows]) => [id, clamp(rows as number, MIN_ROWS, MAX_ROWS)]),
        ) as Partial<Record<WidgetId, number>>;
        setWidgetRows(next);
      } catch {
        setWidgetRows({});
      }
    } else {
      setWidgetRows({});
    }

    const rawSettings = window.localStorage.getItem(DASHBOARD_WIDGET_SETTINGS_STORAGE_KEY);
    if (rawSettings) {
      try {
        const parsed = JSON.parse(rawSettings) as Partial<Record<WidgetId, CardSettings>>;
        setCardSettings(parsed);
      } catch {
        setCardSettings({});
      }
    } else {
      setCardSettings({});
    }

    setLayoutLoaded(true);
  }, [availableWidgetSet, availableWidgets]);

  useEffect(() => {
    window.localStorage.setItem(DASHBOARD_WIDGET_ORDER_STORAGE_KEY, JSON.stringify(widgetOrder));
  }, [widgetOrder]);

  useEffect(() => {
    if (!layoutLoaded) return;
    window.localStorage.setItem(DASHBOARD_WIDGET_SETTINGS_STORAGE_KEY, JSON.stringify(cardSettings));
  }, [cardSettings, layoutLoaded]);

  const updateCardSetting = useCallback(<K extends keyof CardSettings>(id: WidgetId, key: K, value: CardSettings[K]) => {
    setCardSettings((current) => {
      const existing = current[id] ?? {};
      const next: CardSettings = { ...existing, [key]: value };
      return { ...current, [id]: next };
    });
  }, []);

  const resetCardSettings = useCallback((id: WidgetId) => {
    setCardSettings((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  }, []);

  useEffect(() => {
    window.localStorage.setItem(DASHBOARD_WIDGET_SIZE_STORAGE_KEY, JSON.stringify(widgetSizes));
  }, [widgetSizes]);

  useEffect(() => {
    window.localStorage.setItem(DASHBOARD_WIDGET_ROW_STORAGE_KEY, JSON.stringify(widgetRows));
  }, [widgetRows]);

  const deviceData = useMemo(() => (
    (summary.devices ?? []).map((device) => ({
      name: formatBreakdownLabel(device.device_type ?? 'unknown'),
      value: Number(device.count),
      fill: DEVICE_COLORS[device.device_type?.toLowerCase()] ?? '#6b7280',
    })).sort((a, b) => b.value - a.value)
  ), [summary.devices]);

  const browserData = useMemo(() => (
    Object.entries(summary.browserBreakdown ?? {})
      .map(([name, value], index) => ({
        name: formatBreakdownLabel(name),
        value: Number(value),
        fill: PIE_COLORS[index % PIE_COLORS.length],
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6)
  ), [summary.browserBreakdown]);

  const osData = useMemo(() => {
    const OS_COLOR: Record<string, string> = {
      windows: '#34d399',  // emerald
      macos: '#fbbf24',    // amber
      linux: '#fb7185',    // rose
      android: '#84cc16',  // lime — distinct from rose/pink
      ios: '#a78bfa',      // violet
      ipados: '#c084fc',   // purple
      chromeos: '#22d3ee', // cyan
      other: '#60a5fa',    // blue
      unknown: '#71717a',  // zinc
    };
    return Object.entries(summary.osBreakdown ?? {})
      .map(([name, value], index) => ({
        name: formatBreakdownLabel(name),
        value: Number(value),
        fill:
          OS_COLOR[name.toLowerCase()] ??
          PIE_COLORS[(index + 2) % PIE_COLORS.length],
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [summary.osBreakdown]);

  const projectShareData = useMemo(() => (
    (summary.perApp ?? [])
      .map((entry, index) => ({
        name: projectApps.find((project) => project.id === entry.appId)?.name ?? APP_MAP[entry.appId]?.name ?? entry.appId,
        value: entry.totalPageViews,
        fill: PIE_COLORS[index % PIE_COLORS.length],
      }))
      .sort((a, b) => b.value - a.value)
  ), [projectApps, summary.perApp]);

  const activeLineProjects = useMemo(() => {
    if (!isAll) return projectApps;
    return projectApps.filter((project) =>
      chartData.some((row) => Number(row[project.id] ?? 0) > 0),
    );
  }, [chartData, isAll, projectApps]);

  const normalizedReferrers = useMemo(() => {
    const internalDomains = new Set(appDomains.map((domain) => normalizeHostLike(domain)).filter((domain): domain is string => Boolean(domain)));
    const grouped = new Map<string, number>();

    for (const referrer of summary.topReferrers) {
      const host = normalizeHostLike(referrer.referrer);
      if (!host || internalDomains.has(host)) continue;
      grouped.set(host, (grouped.get(host) ?? 0) + referrer.visits);
    }

    return [...grouped.entries()]
      .map(([label, value]) => ({ label, value, prefix: <ReferrerFavicon host={label} /> }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [appDomains, summary.topReferrers]);

  const pageRows = useMemo(() => (
    summary.topPages.slice(0, 8).map((page) => ({
      title: page.title,
      path: page.path,
      host: page.host ?? null,
      views: page.views,
      uniqueViews: page.uniqueViews,
    }))
  ), [summary.topPages]);

  const countryRowsRaw = useMemo(() => (
    summary.topCountries.slice(0, 8).map((country) => ({
      code: country.country,
      count: country.count,
      percentage: country.percentage,
    }))
  ), [summary.topCountries]);

  const exitRows = useMemo(() => (
    (summary.topExitPages ?? []).slice(0, 8).map((page) => ({
      label: page.path,
      value: page.exits,
      detail: 'exits',
    }))
  ), [summary.topExitPages]);

  const metricCards = useMemo(() => ([
    {
      id: 'pageViews' as const,
      label: 'Page Views',
      value: formatNumber(summary.totalPageViews),
      numericValue: summary.totalPageViews,
      detail: previousPeriod ? deltaText(pctDelta(summary.totalPageViews, previousPeriod.totalPageViews), 'vs prev period') : timeframeLabel,
      color: 'cyan' as const,
      icon: Eye,
    },
    {
      id: 'uniqueVisitors' as const,
      label: 'Unique Visitors',
      value: formatNumber(summary.uniqueVisitors),
      numericValue: summary.uniqueVisitors,
      detail: previousPeriod ? deltaText(pctDelta(summary.uniqueVisitors, previousPeriod.uniqueVisitors), 'vs prev period') : appName,
      color: 'violet' as const,
      icon: Users,
    },
    {
      id: 'sessions' as const,
      label: 'Sessions',
      value: formatNumber(summary.totalSessions),
      numericValue: summary.totalSessions,
      detail: previousPeriod ? deltaText(pctDelta(summary.totalSessions, previousPeriod.totalSessions), 'vs prev period') : timeframeLabel,
      color: 'emerald' as const,
      icon: Activity,
    },
    {
      id: 'avgDuration' as const,
      label: 'Avg Duration',
      value: formatCompactDuration(summary.averageSessionDuration),
      valueNode: <DurationNumberFlow ms={summary.averageSessionDuration} />,
      detail: previousPeriod ? deltaText(pctDelta(summary.averageSessionDuration, previousPeriod.averageSessionDuration), 'vs prev period') : 'session average',
      color: 'amber' as const,
      icon: TrendingUp,
    },
    {
      id: 'bounceRate' as const,
      label: 'Bounce Rate',
      value: formatPercentage(summary.bounceRate || 0),
      numericValue: Math.round((summary.bounceRate || 0) * 100),
      numberFormat: { maximumFractionDigits: 0 },
      suffix: '%',
      detail: 'single-page sessions',
      color: 'rose' as const,
      icon: Activity,
    },
    {
      id: 'pagesPerSession' as const,
      label: 'Pages / Session',
      value: summary.totalSessions ? (summary.totalPageViews / summary.totalSessions).toFixed(1) : '—',
      numericValue: summary.totalSessions ? summary.totalPageViews / summary.totalSessions : undefined,
      numberFormat: { maximumFractionDigits: 1, minimumFractionDigits: 1 },
      detail: 'view depth',
      color: 'blue' as const,
      icon: Eye,
    },
  ]), [appName, previousPeriod, summary, timeframeLabel]);

  const handleWidgetDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    setWidgetOrder((current) => {
      const oldIndex = current.indexOf(active.id as WidgetId);
      const newIndex = current.indexOf(over.id as WidgetId);
      if (oldIndex < 0 || newIndex < 0) return current;
      return arrayMove(current, oldIndex, newIndex);
    });
    track('dashboard_widget_reordered', { widget: String(active.id) });
  };

  const handleResizeWidget = (id: WidgetId, deltaCols: number, deltaRows: number) => {
    if (deltaCols !== 0) {
      setWidgetSizes((current) => {
        const currentSize = current[id] ?? DEFAULT_SIZES[id];
        const allowed = ALLOWED_SIZES[id] ?? [currentSize];
        const currentIndex = Math.max(0, allowed.indexOf(currentSize));
        const nextIndex = clamp(currentIndex + deltaCols, 0, allowed.length - 1);
        if (nextIndex === currentIndex) return current;
        return {
          ...current,
          [id]: allowed[nextIndex],
        };
      });
    }

    if (deltaRows !== 0) {
      setWidgetRows((current) => {
        const nextRows = clamp((current[id] ?? DEFAULT_ROWS[id]) + deltaRows, MIN_ROWS, MAX_ROWS);
        if (nextRows === (current[id] ?? DEFAULT_ROWS[id])) return current;
        return {
          ...current,
          [id]: nextRows,
        };
      });
    }

    if (deltaCols !== 0 || deltaRows !== 0) {
      pendingResizeIdRef.current = id;
      if (resizeTrackTimerRef.current) {
        clearTimeout(resizeTrackTimerRef.current);
      }
      resizeTrackTimerRef.current = setTimeout(() => {
        const widget = pendingResizeIdRef.current;
        resizeTrackTimerRef.current = null;
        pendingResizeIdRef.current = null;
        if (widget) {
          track('dashboard_widget_resized', { widget });
        }
      }, 500);
    }
  };

  const widgetConfigs = useMemo<Record<WidgetId, {
    title: string;
    description?: string;
    glow: Glow;
    content: React.ReactNode;
    compact?: boolean;
    bodyClassName?: string;
    panelClassName?: string;
    headerExtra?: React.ReactNode;
  }>>(() => ({
    pageViews: {
      title: 'Page Views',
      glow: 'cyan',
      compact: true,
      content: <MetricWidgetContent card={metricCards.find((card) => card.id === 'pageViews')!} />,
    },
    uniqueVisitors: {
      title: 'Unique Visitors',
      glow: 'violet',
      compact: true,
      content: <MetricWidgetContent card={metricCards.find((card) => card.id === 'uniqueVisitors')!} />,
    },
    sessions: {
      title: 'Sessions',
      glow: 'emerald',
      compact: true,
      content: <MetricWidgetContent card={metricCards.find((card) => card.id === 'sessions')!} />,
    },
    avgDuration: {
      title: 'Avg Duration',
      glow: 'amber',
      compact: true,
      content: <MetricWidgetContent card={metricCards.find((card) => card.id === 'avgDuration')!} />,
    },
    bounceRate: {
      title: 'Bounce Rate',
      glow: 'rose',
      compact: true,
      content: <MetricWidgetContent card={metricCards.find((card) => card.id === 'bounceRate')!} />,
    },
    pagesPerSession: {
      title: 'Pages / Session',
      glow: 'blue',
      compact: true,
      content: <MetricWidgetContent card={metricCards.find((card) => card.id === 'pagesPerSession')!} />,
    },
    trafficTrend: {
      title: 'Page Views & Visitors',
      description: isAll ? 'Daily page-view totals across all tracked projects.' : 'Daily page views and unique visitors across the selected range.',
      glow: 'cyan',
      bodyClassName: 'h-full',
      panelClassName: 'p-0 pr-3 pb-2',
      headerExtra: (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); void addAnnotation(); }}
          className="rounded-md border border-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-zinc-200"
          title="Add annotation"
        >
          + note
        </button>
      ),
      content: (
        <AreaChart
          data={
            isAll
              ? (chartData as Array<Record<string, number> & { date: string; total: number }>).map((row) => ({
                  date: row.date,
                  views: row.total,
                  visitors: 0,
                }))
              : (chartData as { date: string; views: number; visitors: number }[])
          }
          annotations={annotations}
        />
      ),
    },
    activityHeatmap: {
      title: 'Traffic Heatmap',
      description: heatmapMode === '1h' ? 'Weekday activity by hour.' : 'Weekday activity by 3-hour block.',
      glow: 'teal',
      headerExtra: (
        <div
          className="inline-flex rounded-md border border-white/[0.06] bg-white/[0.02] p-0.5 text-[10px] font-medium text-zinc-500"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {(['1h', '3h'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setHeatmapMode(m)}
              onPointerDown={(e) => e.stopPropagation()}
              className={joinClasses(
                'rounded-[5px] px-2 py-1 transition-colors',
                heatmapMode === m ? 'bg-white/[0.06] text-zinc-200' : 'hover:text-zinc-300',
              )}
            >
              {m === '1h' ? '1 hr' : '3 hr'}
            </button>
          ))}
        </div>
      ),
      panelClassName: 'p-0',
      content: <PeakActivityHeatmap data={heatmapData} mode={heatmapMode} />,
    },
    deviceMix: {
      title: 'Device Mix',
      description: 'Session share across desktop, mobile, and tablet.',
      glow: 'emerald',
      content: deviceData.length > 0 ? <PieChart data={deviceData} /> : <EmptyState label="No device data yet" />,
    },
    browserMix: {
      title: 'Browser Share',
      description: 'Which browsers are sending the most traffic.',
      glow: 'violet',
      content: browserData.length > 0 ? <PieChart data={browserData} /> : <EmptyState label="No browser data yet" />,
    },
    operatingSystems: {
      title: 'Operating Systems',
      description: 'OS distribution behind your traffic.',
      glow: 'blue',
      panelClassName: 'p-0',
      content: (
        <StackedShareBar
          items={osData.map((item) => ({
            label: item.name,
            value: item.value,
            fill: item.fill,
          }))}
          emptyLabel="No OS data yet"
        />
      ),
    },
    topPages: {
      title: 'Top Pages',
      description: 'Most viewed routes in the selected range.',
      glow: 'cyan',
      panelClassName: 'p-0',
      content: <PageList items={pageRows} emptyLabel="No page data yet" />,
    },
    topReferrers: {
      title: 'Top Referrers',
      description: 'External sources only, with self-referrals removed.',
      glow: 'violet',
      content: <HorizontalDistribution items={normalizedReferrers} emptyLabel="No external referrer data yet" />,
    },
    topCountries: {
      title: 'Top Countries',
      description: 'Where sessions originated geographically.',
      glow: 'emerald',
      panelClassName: 'p-0',
      content: (
        <CountryLeaderboard
          items={countryRowsRaw}
          compact={(widgetSizes.topCountries ?? DEFAULT_SIZES.topCountries) === 'statWide'}
        />
      ),
    },
    topExitPages: {
      title: 'Top Exit Pages',
      description: 'Routes where sessions most often ended.',
      glow: 'amber',
      content: <HorizontalDistribution items={exitRows} emptyLabel="No exit-page data yet" />,
    },
    projectShare: {
      title: 'Project Share',
      description: 'How page views split across your tracked projects.',
      glow: 'pink',
      content: projectShareData.length > 0 ? <Treemap data={projectShareData} /> : <EmptyState label="No project-share data yet" />,
    },
    eventFunnel: {
      title: 'Event Funnel',
      description: 'Drop-off across the most-fired custom events.',
      glow: 'amber',
      content: <EventFunnel steps={funnelData} />,
    },
    bounceGauge: {
      title: 'Bounce Rate',
      description: 'Share of single-page sessions, at a glance.',
      glow: 'rose',
      panelClassName: 'p-3',
      content: <RadialGauge value={Math.round((summary.bounceRate || 0) * 100)} max={100} label="bounce" color="#fb7185" />,
    },
    hourlyTraffic: {
      title: 'Hourly Traffic',
      description: 'Page views by hour of day, summed across the period.',
      glow: 'cyan',
      content: <HourlyBarChart data={heatmapData} />,
    },
    searchQueries: {
      title: 'Search Queries',
      description: 'Top Google Search Console queries over the last 28 days.',
      glow: 'violet',
      panelClassName: 'p-0',
      content: <SearchQueriesWidget appId={isAll ? null : appId} />,
    },
    lineTrend: {
      title: isAll ? 'Page Views by Project (lines)' : 'Views & Visitors (lines)',
      description: isAll ? 'Daily page views per project as line trends.' : 'Line view of daily page views and unique visitors.',
      glow: 'cyan',
      bodyClassName: 'h-full',
      panelClassName: 'p-0 pr-3 pb-2',
      headerExtra: (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); void addAnnotation(); }}
          className="rounded-md border border-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-zinc-200"
          title="Add annotation"
        >
          + note
        </button>
      ),
      content: (
        <LineChart
          data={chartData as Array<Record<string, string | number | undefined> & { date: string }>}
          lines={
            isAll
              ? activeLineProjects.map((app) => ({
                  dataKey: app.id,
                  name: app.name,
                  stroke: APP_LINE_COLORS[app.id] ?? '#6b7280',
                }))
              : [
                  { dataKey: 'views', name: 'Views', stroke: '#22d3ee' },
                  { dataKey: 'visitors', name: 'Visitors', stroke: '#a78bfa', strokeDasharray: '4 2' },
                ]
          }
          annotations={annotations}
        />
      ),
    },
    aiSummary: {
      title: 'AI Summary',
      description: 'Plain-language read of what changed vs the previous period.',
      glow: 'violet',
      panelClassName: 'p-0',
      content: <AISummaryWidget appId={isAll ? '__all__' : appId} timeframe={timeframeToCode(timeframeLabel)} />,
    },
    realtimeFeed: {
      title: 'Realtime',
      description: 'Live events streaming in via SummonFlow.',
      glow: 'emerald',
      panelClassName: 'p-0',
      content: <RealtimeFeedWidget appId={isAll ? '__all__' : appId} />,
    },
  }), [activeLineProjects, appName, browserData, chartData, deviceData, exitRows, heatmapData, heatmapMode, isAll, metricCards, normalizedReferrers, countryRowsRaw, osData, pageRows, projectApps, projectShareData, widgetSizes.topCountries, funnelData, summary.bounceRate, appId, timeframeLabel, annotations, addAnnotation]);

  return (
    <DndContext
      collisionDetection={closestCorners}
      sensors={sensors}
      onDragStart={incrementInteraction}
      onDragCancel={decrementInteraction}
      onDragEnd={(event) => {
        decrementInteraction();
        handleWidgetDragEnd(event);
      }}
    >
      <SortableContext items={widgetOrder} strategy={rectSortingStrategy}>
        <div
          ref={gridContainerRef}
          data-dashboard-grid
          className="relative grid auto-rows-auto grid-cols-1 items-stretch gap-4 md:grid-cols-12 xl:auto-rows-[12px] xl:grid-cols-[repeat(24,minmax(0,1fr))] xl:grid-flow-row-dense"
        >
          {/* Magnetic grid-dot overlay. A repeating 24×24 radial-gradient
              draws the dot pattern; a second radial-gradient mask centered
              on the cursor (driven by --grid-cursor-x/y) brightens dots
              near the pointer and fades them at the edges. The overlay is
              `pointer-events-none` so it never steals interactions, and
              `-z-[1]` keeps it behind every widget. */}
          <div
            aria-hidden
            className={joinClasses(
              'pointer-events-none absolute inset-[-12px] -z-[1] rounded-2xl transition-opacity duration-300',
              activeInteractionCount > 0 ? 'opacity-100' : 'opacity-0',
            )}
            style={{
              backgroundImage:
                'radial-gradient(circle, rgba(255,255,255,0.32) 1.25px, transparent 1.75px)',
              backgroundSize: '24px 24px',
              WebkitMaskImage:
                'radial-gradient(circle 240px at var(--grid-cursor-x, 50%) var(--grid-cursor-y, 50%), rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.35) 55%, transparent 100%)',
              maskImage:
                'radial-gradient(circle 240px at var(--grid-cursor-x, 50%) var(--grid-cursor-y, 50%), rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.35) 55%, transparent 100%)',
            }}
          />
          {layoutLoaded && widgetOrder
            .filter((id) => availableWidgetSet.has(id))
            .map((id) => (
              <OverviewSortableItem
                key={id}
                id={id}
                title={widgetConfigs[id].title}
                description={widgetConfigs[id].description}
                glow={cardSettings[id]?.hue ?? widgetConfigs[id].glow}
                compact={widgetConfigs[id].compact}
                size={widgetSizes[id] ?? DEFAULT_SIZES[id]}
                rows={widgetRows[id] ?? DEFAULT_ROWS[id]}
                bodyClassName={widgetConfigs[id].bodyClassName}
                panelClassName={widgetConfigs[id].panelClassName}
                headerExtra={widgetConfigs[id].headerExtra}
                onResize={handleResizeWidget}
                onResizeActiveChange={(active) => {
                  if (active) incrementInteraction();
                  else decrementInteraction();
                }}
                flipped={flippedCardId === id}
                onFlip={() => setFlippedCardId((current) => current === id ? null : id)}
                settings={cardSettings[id]}
                onSettingChange={(key, value) => updateCardSetting(id, key, value)}
                onSettingsReset={() => resetCardSettings(id)}
                supportsChartType={['trafficTrend', 'lineTrend', 'hourlyTraffic'].includes(id)}
              >
                {widgetConfigs[id].content}
              </OverviewSortableItem>
            ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function deltaText(delta: number | null, suffix: string) {
  if (delta === null || delta === undefined) return suffix;
  return `${delta >= 0 ? '+' : '-'}${Math.abs(delta)}% ${suffix}`;
}

function MetricWidgetContent({
  card,
}: {
  card: {
    value: string;
    numericValue?: number;
    numberFormat?: React.ComponentProps<typeof NumberFlow>['format'];
    suffix?: string;
    valueNode?: React.ReactNode;
    detail: string;
    color: MetricColor;
    icon: typeof Eye;
  };
}) {
  const Icon = card.icon;
  const pctMatch = card.detail.match(/^([+-])(\d+)%/);
  const pctSign = pctMatch?.[1];
  const pctValue = pctMatch?.[2] ? Number(pctMatch[2]) : null;
  const pctIsNegative = pctSign === '-';
  return (
    <div className="flex items-center gap-3 py-0">
      <div className={joinClasses('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', METRIC_ICON_BG[card.color])}>
        <Icon className={joinClasses('h-4 w-4', METRIC_ICON_COLOR[card.color])} />
      </div>
      <p className="truncate font-mono text-xl font-semibold text-white">
        {card.valueNode ? card.valueNode : typeof card.numericValue === 'number' ? (
          <NumberFlow
            value={card.numericValue}
            format={card.numberFormat ?? { notation: 'compact', maximumFractionDigits: 1 }}
            suffix={card.suffix}
          />
        ) : (
          card.value
        )}
      </p>
      {pctValue !== null ? (
        <span
          className={joinClasses(
            'shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-medium',
            pctIsNegative ? 'bg-rose-400/10 text-rose-300' : 'bg-emerald-400/10 text-emerald-300',
          )}
          title="vs previous period"
        >
          <NumberFlow
            value={pctIsNegative ? -pctValue : pctValue}
            format={{ signDisplay: 'always' }}
            suffix="%"
          />
        </span>
      ) : null}
    </div>
  );
}

function CardSettingsPanel({
  title,
  compact,
  settings,
  supportsChartType,
  onChange,
  onReset,
  onClose,
}: {
  title: string;
  compact?: boolean;
  settings?: CardSettings;
  supportsChartType: boolean;
  onChange: <K extends keyof CardSettings>(key: K, value: CardSettings[K]) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <div
      onPointerDown={stop}
      onClick={stop}
      className={joinClasses('flex h-full min-h-0 flex-col bg-[#0e0f13]', compact ? 'px-4 py-3' : 'px-5 py-4')}
    >
      <div className="flex items-center justify-between gap-2">
        <p className={compact ? 'text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75' : 'text-sm font-semibold text-white'}>
          {title} · settings
        </p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => { stop(e); onReset(); }}
            className="rounded-md p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
            title="Reset to defaults"
            aria-label="Reset to defaults"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => { stop(e); onClose(); }}
            className="rounded-md p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
            title="Close"
            aria-label="Close settings"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Color</p>
          <div className="flex flex-wrap gap-1.5">
            {HUE_OPTIONS.map((hue) => (
              <button
                key={hue}
                type="button"
                onClick={(e) => { stop(e); onChange('hue', hue); }}
                className={joinClasses(
                  'h-5 w-5 rounded-full ring-offset-1 ring-offset-[#0e0f13] transition-all',
                  HUE_SWATCH[hue],
                  settings?.hue === hue ? 'ring-2 ring-white/80 scale-110' : 'opacity-70 hover:opacity-100',
                )}
                aria-label={`Set color ${hue}`}
              />
            ))}
          </div>
        </div>

        {supportsChartType ? (
          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Chart type</p>
            <div className="flex gap-1">
              {(['line', 'area', 'bar'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={(e) => { stop(e); onChange('chartType', t); }}
                  className={joinClasses(
                    'rounded-md border px-2 py-1 font-mono text-[11px] capitalize transition-colors',
                    (settings?.chartType ?? 'line') === t
                      ? 'border-white/20 bg-white/[0.08] text-white'
                      : 'border-white/[0.06] text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200',
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Date range</p>
          <div className="flex flex-wrap gap-1">
            {(['inherit', '1d', '7d', '30d', '90d'] as const).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={(e) => { stop(e); onChange('timeframe', tf); }}
                className={joinClasses(
                  'rounded-md border px-2 py-1 font-mono text-[11px] transition-colors',
                  (settings?.timeframe ?? 'inherit') === tf
                    ? 'border-white/20 bg-white/[0.08] text-white'
                    : 'border-white/[0.06] text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200',
                )}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function OverviewSortableItem({
  id,
  title,
  description,
  glow,
  compact,
  size,
  rows,
  bodyClassName,
  panelClassName,
  headerExtra,
  onResize,
  onResizeActiveChange,
  flipped,
  onFlip,
  settings,
  onSettingChange,
  onSettingsReset,
  supportsChartType,
  children,
}: {
  id: WidgetId;
  title: string;
  description?: string;
  glow: Glow;
  compact?: boolean;
  size: WidgetSize;
  rows: number;
  bodyClassName?: string;
  panelClassName?: string;
  headerExtra?: React.ReactNode;
  onResize: (id: WidgetId, deltaCols: number, deltaRows: number) => void;
  onResizeActiveChange?: (active: boolean) => void;
  flipped: boolean;
  onFlip: () => void;
  settings?: CardSettings;
  onSettingChange: <K extends keyof CardSettings>(key: K, value: CardSettings[K]) => void;
  onSettingsReset: () => void;
  supportsChartType: boolean;
  children: React.ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  const [activeResize, setActiveResize] = useState<'sw' | 'se' | 's' | 'w' | 'e' | null>(null);

  const startResize = (event: React.PointerEvent<HTMLButtonElement>, direction: 'sw' | 'se' | 's' | 'w' | 'e') => {
    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startY = event.clientY;
    let lastCols = 0;
    let lastRows = 0;
    setActiveResize(direction);
    onResizeActiveChange?.(true);

    let pxPerCol = 53;
    const gridEl = (event.currentTarget as HTMLElement).closest('[data-dashboard-grid]');
    if (gridEl instanceof HTMLElement) {
      const measured = gridEl.getBoundingClientRect().width / 24;
      if (measured > 4) pxPerCol = measured;
    }

    const handleMove = (moveEvent: PointerEvent) => {
      const rawDeltaX = moveEvent.clientX - startX;
      const rawDeltaY = moveEvent.clientY - startY;
      const nextCols = direction === 's' ? 0 : Math.round(rawDeltaX / pxPerCol);
      const nextRows = (direction === 'w' || direction === 'e') ? 0 : Math.round(rawDeltaY / (ROW_PIXEL_HEIGHT + 2));
      const deltaCols = nextCols - lastCols;
      const deltaRows = nextRows - lastRows;

      if (deltaCols !== 0 || deltaRows !== 0) {
        lastCols = nextCols;
        lastRows = nextRows;
        onResize(id, deltaCols, deltaRows);
      }
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      setActiveResize(null);
      onResizeActiveChange?.(false);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const glowClass = compact
    ? (
      glow === 'cyan' ? 'before:bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.07),transparent_72%)]' :
      glow === 'violet' ? 'before:bg-[radial-gradient(circle_at_top_left,rgba(167,139,250,0.07),transparent_72%)]' :
      glow === 'emerald' ? 'before:bg-[radial-gradient(circle_at_top_left,rgba(52,211,153,0.07),transparent_72%)]' :
      glow === 'amber' ? 'before:bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.07),transparent_72%)]' :
      glow === 'rose' ? 'before:bg-[radial-gradient(circle_at_top_left,rgba(251,113,133,0.07),transparent_72%)]' :
      glow === 'blue' ? 'before:bg-[radial-gradient(circle_at_top_left,rgba(96,165,250,0.07),transparent_72%)]' :
      glow === 'pink' ? 'before:bg-[radial-gradient(circle_at_top_left,rgba(244,114,182,0.07),transparent_72%)]' :
      'before:bg-[radial-gradient(circle_at_top_left,rgba(20,184,166,0.07),transparent_72%)]'
    )
    : (
      glow === 'cyan' ? 'before:bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.10),transparent_72%)]' :
      glow === 'violet' ? 'before:bg-[radial-gradient(circle_at_top_left,rgba(167,139,250,0.10),transparent_72%)]' :
      glow === 'emerald' ? 'before:bg-[radial-gradient(circle_at_top_left,rgba(52,211,153,0.10),transparent_72%)]' :
      glow === 'amber' ? 'before:bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.10),transparent_72%)]' :
      glow === 'rose' ? 'before:bg-[radial-gradient(circle_at_top_left,rgba(251,113,133,0.10),transparent_72%)]' :
      glow === 'blue' ? 'before:bg-[radial-gradient(circle_at_top_left,rgba(96,165,250,0.10),transparent_72%)]' :
      glow === 'pink' ? 'before:bg-[radial-gradient(circle_at_top_left,rgba(244,114,182,0.10),transparent_72%)]' :
      'before:bg-[radial-gradient(circle_at_top_left,rgba(20,184,166,0.10),transparent_72%)]'
    );

  const topBorderClass =
    glow === 'cyan' ? 'border-t-cyan-200/15' :
    glow === 'violet' ? 'border-t-violet-200/15' :
    glow === 'emerald' ? 'border-t-emerald-200/15' :
    glow === 'amber' ? 'border-t-amber-200/15' :
    glow === 'rose' ? 'border-t-rose-200/15' :
    glow === 'blue' ? 'border-t-blue-200/15' :
    glow === 'pink' ? 'border-t-pink-200/15' :
    'border-t-teal-200/15';

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        gridRow: `span ${rows} / span ${rows}`,
        minHeight: `${Math.max(48, rows * (ROW_PIXEL_HEIGHT + 2))}px`,
      }}
      className={joinClasses(
        compact ? 'rounded-xl will-change-transform' : 'rounded-2xl will-change-transform',
        activeResize ? 'cursor-default' : 'cursor-grab active:cursor-grabbing',
        'border-x-0 border-t overflow-hidden outline-none focus:outline-none focus-visible:outline-none',
        topBorderClass,
        WIDGET_SIZE_CLASS[size],
        WIDGET_SHADOW_CLASS[size],
        isDragging && 'z-40',
      )}
      {...attributes}
      {...(activeResize || flipped ? {} : listeners)}
    >
      <motion.div
        layout={!isDragging}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className={joinClasses(
          'group relative h-full select-none bg-[#101216]/95 before:pointer-events-none before:absolute before:inset-0 animate-card-in [perspective:1400px]',
          glowClass,
        )}
      >
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.045),rgba(255,255,255,0.01)_48%,rgba(255,255,255,0))]" />
        <div
          className={joinClasses(
            'relative h-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] [transform-style:preserve-3d]',
            flipped && '[transform:rotateY(180deg)]',
          )}
        >
          <div className={joinClasses('absolute inset-0 flex flex-col [backface-visibility:hidden]', flipped && 'pointer-events-none')}>
          <div className="flex items-start justify-between gap-3 pl-[17px] pr-5 pt-[13px] pb-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <p className="text-sm font-semibold text-white">{title}</p>
              <button
                type="button"
                aria-label={`Settings for ${title}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); onFlip(); }}
                className="rounded-md p-0.5 text-zinc-500 opacity-0 transition-all hover:bg-white/[0.06] hover:text-zinc-200 group-hover:opacity-100"
              >
                <SettingsIcon className="h-3 w-3" />
              </button>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {headerExtra}
            </div>
          </div>
          {description ? (
            <p className="pl-[17px] pr-5 -mt-1.5 pb-1 text-xs text-zinc-500">{description}</p>
          ) : null}

          <div
            className={joinClasses(
              'relative flex min-h-0 flex-1 flex-col',
              compact ? 'pb-3 pt-1 flex justify-center px-3.5' : 'px-3 pb-3 pt-2',
              bodyClassName,
            )}
          >
            {compact ? (
              children
            ) : (
              <div
                className={joinClasses(
                  'relative flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-black/25',
                )}
              >
                <ScrollFade className={panelClassName ?? 'px-4 py-4'}>
                  {children}
                </ScrollFade>
              </div>
            )}
          </div>
          </div>

          <div className={joinClasses('absolute inset-0 flex flex-col [transform:rotateY(180deg)] [backface-visibility:hidden]', !flipped && 'pointer-events-none')}>
            <CardSettingsPanel
              title={title}
              compact={compact}
              settings={settings}
              supportsChartType={supportsChartType}
              onChange={onSettingChange}
              onReset={onSettingsReset}
              onClose={onFlip}
            />
          </div>
        </div>

          <button
            type="button"
            aria-label={`Resize ${title} smaller or taller`}
            className="group/sw absolute bottom-0 left-0 z-[1] h-6 w-6 cursor-sw-resize outline-none"
            onPointerDown={(event) => startResize(event, 'sw')}
          >
            <span
              aria-hidden
              className={joinClasses(
                'pointer-events-none absolute bottom-1 left-1 h-4 w-4 border-b-2 border-l-2 transition-all duration-200',
                compact ? 'rounded-bl-[8px]' : 'rounded-bl-[12px]',
                activeResize === 'sw'
                  ? 'border-white/80 opacity-100'
                  : 'border-white/[0.2] opacity-0 group-hover/sw:opacity-100 group-hover/sw:scale-110 group-hover/sw:border-white/[0.55]',
              )}
            />
          </button>
          <button
            type="button"
            aria-label={`Resize ${title} wider or narrower`}
            className="group/w absolute top-1/2 left-0 z-[1] h-9 w-3 -translate-y-1/2 cursor-ew-resize outline-none"
            onPointerDown={(event) => startResize(event, 'w')}
          >
            <span
              aria-hidden
              className={joinClasses(
                'pointer-events-none absolute left-1 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full transition-all duration-200',
                activeResize === 'w'
                  ? 'bg-white/80 opacity-100'
                  : 'bg-white/[0.2] opacity-0 group-hover/w:opacity-100 group-hover/w:scale-y-110 group-hover/w:bg-white/[0.55]',
              )}
            />
          </button>
          <button
            type="button"
            aria-label={`Resize ${title} wider or narrower`}
            className="group/e absolute top-1/2 right-0 z-[1] h-9 w-3 -translate-y-1/2 cursor-ew-resize outline-none"
            onPointerDown={(event) => startResize(event, 'e')}
          >
            <span
              aria-hidden
              className={joinClasses(
                'pointer-events-none absolute right-1 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full transition-all duration-200',
                activeResize === 'e'
                  ? 'bg-white/80 opacity-100'
                  : 'bg-white/[0.2] opacity-0 group-hover/e:opacity-100 group-hover/e:scale-y-110 group-hover/e:bg-white/[0.55]',
              )}
            />
          </button>
          <button
            type="button"
            aria-label={`Resize ${title} taller or shorter`}
            className="group/s absolute bottom-0 left-1/2 z-[1] h-3 w-9 -translate-x-1/2 cursor-ns-resize outline-none"
            onPointerDown={(event) => startResize(event, 's')}
          >
            <span
              aria-hidden
              className={joinClasses(
                'pointer-events-none absolute bottom-1 left-1/2 h-[2px] w-4 -translate-x-1/2 rounded-full transition-all duration-200',
                activeResize === 's'
                  ? 'bg-white/80 opacity-100'
                  : 'bg-white/[0.2] opacity-0 group-hover/s:opacity-100 group-hover/s:scale-x-110 group-hover/s:bg-white/[0.55]',
              )}
            />
          </button>
          <button
            type="button"
            aria-label={`Resize ${title} larger or taller`}
            className="group/se absolute bottom-0 right-0 z-[1] h-6 w-6 cursor-se-resize outline-none"
            onPointerDown={(event) => startResize(event, 'se')}
          >
            <span
              aria-hidden
              className={joinClasses(
                'pointer-events-none absolute bottom-1 right-1 h-4 w-4 border-r-2 border-b-2 transition-all duration-200',
                compact ? 'rounded-br-[8px]' : 'rounded-br-[12px]',
                activeResize === 'se'
                  ? 'border-white/80 opacity-100'
                  : 'border-white/[0.2] opacity-0 group-hover/se:opacity-100 group-hover/se:scale-110 group-hover/se:border-white/[0.55]',
              )}
            />
          </button>
      </motion.div>
    </div>
  );
}

function PageList({
  items,
  emptyLabel,
}: {
  items: Array<{ title: string | null; path: string; host?: string | null; views: number; uniqueViews: number }>;
  emptyLabel: string;
}) {
  if (items.length === 0) return <EmptyState label={emptyLabel} />;

  return (
    <ul className="divide-y divide-white/[0.05]">
      {items.map((item, index) => (
        <li key={`${item.host ?? ''}${item.path}-${index}`} className="flex items-start justify-between gap-4 px-4 py-2">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            {item.host ? <ReferrerFavicon host={item.host} size={20} /> : null}
            <div className="min-w-0">
              <p className="truncate text-sm text-white leading-tight">{item.title || item.path}</p>
              {item.title ? (
                <p className="mt-0.5 truncate font-mono text-xs text-zinc-500 leading-tight">{item.path}</p>
              ) : null}
            </div>
          </div>
          <div className="shrink-0 text-right leading-tight">
            <p className="text-sm text-white">
              <span className="font-mono"><NumberFlow value={item.views} /></span> <span className="text-zinc-500">page views</span>
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">
              <span className="font-mono"><NumberFlow value={item.uniqueViews} /></span> unique
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function HorizontalDistribution({
  items,
  emptyLabel,
}: {
  items: Array<{ label: string; value: number; detail?: string; fill?: string; prefix?: React.ReactNode }>;
  emptyLabel: string;
}) {
  if (items.length === 0) return <EmptyState label={emptyLabel} />;

  const max = Math.max(...items.map((item) => item.value), 1);

  return (
    <div className="space-y-3">
      {items.map((item, index) => {
        const width = Math.max(6, Math.round((item.value / max) * 100));
        const fill = item.fill ?? PIE_COLORS[index % PIE_COLORS.length];
        return (
          <div key={item.label} className="space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                {item.prefix ? <span className="shrink-0">{item.prefix}</span> : null}
                <div className="min-w-0">
                  <p className="truncate text-sm text-zinc-200">{item.label}</p>
                  {item.detail ? <p className="text-xs text-zinc-500">{item.detail}</p> : null}
                </div>
              </div>
              <span className="shrink-0 font-mono text-sm text-zinc-400">
                <NumberFlow value={item.value} />
              </span>
            </div>
            <div className="h-[9px] overflow-hidden rounded-full bg-white/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${width}%`,
                  background: `linear-gradient(180deg, ${fill} 0%, ${fill}b3 100%)`,
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18)',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ReferrerFavicon({
  host,
  size = 16,
  className,
}: {
  host: string;
  size?: number;
  className?: string;
}) {
  const dim = `${size}px`;
  if (!host || host === 'Direct') {
    return (
      <span
        className={`flex shrink-0 items-center justify-center rounded-sm bg-white/[0.06] font-semibold text-zinc-400 ${className ?? ''}`}
        style={{ width: dim, height: dim, fontSize: Math.max(8, Math.round(size / 2)) }}
      >
        —
      </span>
    );
  }
  // Try the host's own favicon first (always fresh), then fall back to Google's
  // cached favicon service, then hide. Google's s2 is heavily cached and often
  // serves stale icons after a site updates its favicon.
  const fetchSize = Math.max(32, size * 2);
  return (
    <img
      src={`https://${host}/favicon.ico`}
      alt=""
      width={size}
      height={size}
      className={`shrink-0 rounded ${className ?? ''}`}
      style={{ width: dim, height: dim }}
      loading="lazy"
      onError={(event) => {
        const img = event.currentTarget as HTMLImageElement;
        if (img.dataset.step !== 'fallback') {
          img.dataset.step = 'fallback';
          img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=${fetchSize}`;
        } else {
          img.style.display = 'none';
        }
      }}
    />
  );
}

function StackedShareBar({
  items,
  emptyLabel,
}: {
  items: Array<{ label: string; value: number; fill?: string }>;
  emptyLabel: string;
}) {
  if (items.length === 0) return <EmptyState label={emptyLabel} />;

  const total = items.reduce((sum, item) => sum + item.value, 0) || 1;

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-5 pb-4">
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          {items.map((item, index) => {
            const pct = (item.value / total) * 100;
            if (pct <= 0) return null;
            const fill = item.fill ?? PIE_COLORS[index % PIE_COLORS.length];
            return (
              <div
                key={item.label}
                title={`${item.label} · ${item.value.toLocaleString()} (${pct.toFixed(1)}%)`}
                style={{
                  width: `${pct}%`,
                  background: `linear-gradient(180deg, ${fill} 0%, ${fill}b3 100%)`,
                  boxShadow: `inset 0 1px 0 rgba(255,255,255,0.18)`,
                }}
              />
            );
          })}
        </div>
      </div>
      <div className="border-t border-white/[0.05]" />
      <ul className="flex-1 divide-y divide-white/[0.05] overflow-y-auto">
        {items.map((item, index) => {
          const pct = (item.value / total) * 100;
          const fill = item.fill ?? PIE_COLORS[index % PIE_COLORS.length];
          return (
            <li key={item.label} className="flex items-center gap-3 px-5 py-2.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{
                  background: `radial-gradient(circle at 30% 30%, ${fill}ff 0%, ${fill}cc 60%, ${fill}80 100%)`,
                  boxShadow: `0 0 6px ${fill}66`,
                }}
                aria-hidden
              />
              <span className="min-w-0 flex-1 truncate text-sm text-zinc-200">{item.label}</span>
              <span className="shrink-0 font-mono text-xs text-zinc-500">
                <NumberFlow value={pct} format={{ maximumFractionDigits: 1 }} suffix="%" />
              </span>
              <span className="w-12 shrink-0 text-right font-mono text-sm text-zinc-300">
                <NumberFlow value={item.value} />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const REGION_NAMES = (() => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' });
  } catch {
    return null;
  }
})();

function fullCountryName(code: string) {
  if (!code) return '';
  try {
    return REGION_NAMES?.of(code.toUpperCase()) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

function CountryLeaderboard({
  items,
  compact,
}: {
  items: Array<{ code: string; count: number; percentage: number }>;
  compact: boolean;
}) {
  if (items.length === 0) return <EmptyState label="No country data yet" />;

  return (
    <ul className="divide-y divide-white/[0.05]">
      {items.map((item) => (
        <li
          key={item.code}
          className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-white/[0.02]"
        >
          <CountryFlag code={item.code} className="mt-[2px] h-6 w-9 shrink-0 rounded-[3px]" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-zinc-200">
              {compact ? item.code.toUpperCase() : fullCountryName(item.code)}
            </p>
            <p className="font-mono text-xs text-zinc-500">
              <NumberFlow value={item.percentage} suffix="%" />
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-mono text-sm font-semibold text-zinc-100">
              <NumberFlow value={item.count} />
            </p>
            <p className="text-[10px] uppercase tracking-[0.14em] text-zinc-500">visits</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function RankedLeaderboard({
  items,
  valueLabel,
  emptyLabel,
}: {
  items: Array<{ label: React.ReactNode; value: number; detail?: string }>;
  valueLabel?: string;
  emptyLabel: string;
}) {
  if (items.length === 0) return <EmptyState label={emptyLabel} />;
  const top = items[0]?.value || 1;

  return (
    <ol className="space-y-2">
      {items.map((item, index) => {
        const share = item.value / top;
        return (
          <li
            key={index}
            className="group/row flex items-center gap-3 rounded-lg border border-white/[0.05] bg-white/[0.015] px-3 py-2 transition-colors hover:border-white/[0.12]"
          >
            <span
              className={joinClasses(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-semibold tabular-nums',
                index === 0
                  ? 'bg-amber-400/15 text-amber-300'
                  : index === 1
                    ? 'bg-zinc-300/10 text-zinc-200'
                    : index === 2
                      ? 'bg-orange-400/10 text-orange-300'
                      : 'bg-white/[0.04] text-zinc-500',
              )}
            >
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-zinc-200">{item.label}</p>
              {item.detail ? <p className="text-xs text-zinc-500">{item.detail}</p> : null}
            </div>
            <div
              className="h-1.5 w-12 shrink-0 rounded-full bg-cyan-400/40 transition-all"
              style={{ opacity: 0.35 + share * 0.65 }}
              aria-hidden
            />
            <span className="w-14 shrink-0 text-right font-mono text-sm text-zinc-300">
              <NumberFlow value={item.value} />
              {valueLabel ? <span className="ml-1 text-[10px] text-zinc-500">{valueLabel}</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const FUNNEL_PALETTE = ['#22d3ee', '#a78bfa', '#34d399', '#fbbf24', '#fb7185', '#60a5fa'];

function HourlyBarChart({ data }: { data: ActivityHeatmapPoint[] }) {
  const totals = useMemo(() => {
    const arr = Array.from({ length: 24 }, () => 0);
    for (const point of data) arr[point.hour] = (arr[point.hour] ?? 0) + point.count;
    return arr;
  }, [data]);
  const max = Math.max(1, ...totals);
  if (data.length === 0) return <EmptyState label="No hourly traffic yet" />;

  const labelFor = (h: number) => {
    if (h === 0) return '12a';
    if (h === 12) return '12p';
    return h < 12 ? `${h}a` : `${h - 12}p`;
  };

  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex flex-1 items-stretch gap-[3px]">
        {totals.map((count, hour) => {
          const heightPct = (count / max) * 100;
          return (
            <div key={hour} className="flex h-full flex-1 flex-col items-center justify-end" title={`${labelFor(hour)} · ${count.toLocaleString()} page views`}>
              <div
                className="w-full rounded-t-[3px] transition-all"
                style={{
                  height: `${Math.max(2, heightPct)}%`,
                  background: 'linear-gradient(180deg, rgba(34,211,238,0.85) 0%, rgba(34,211,238,0.35) 100%)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.15)',
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-[3px] text-[10px] text-zinc-600">
        {totals.map((_, hour) => (
          <span key={hour} className="flex-1 text-center font-mono">
            {hour % 3 === 0 ? labelFor(hour) : ''}
          </span>
        ))}
      </div>
    </div>
  );
}

function EventFunnel({ steps }: { steps: Array<{ name: string; count: number }> }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (steps.length === 0) {
    return <EmptyState label="No custom events yet — call track() in the SDK" />;
  }
  const totalCount = steps[0]?.count ?? 0;
  const data = steps.map((step, index) => ({
    stage: step.name,
    count: step.count,
    fill: FUNNEL_PALETTE[index % FUNNEL_PALETTE.length],
  }));

  return (
    <div className="flex h-full min-h-0 items-stretch gap-0">
      <div className="flex h-full flex-col" style={{ minWidth: '116px' }}>
        {data.map((stage, index) => {
          const relativePercent = (stage.count / (totalCount || 1)) * 100;
          const isEvenRow = index % 2 === 1;
          const heightPct = 100 / data.length;
          const isHovered = hoveredIndex === index;

          return (
            <div
              key={stage.stage}
              className={joinClasses(
                'flex flex-col justify-center rounded-l-md py-2 pr-3 pl-5',
                isEvenRow && 'border border-r-0 border-white/[0.06] bg-white/[0.02]',
                isHovered && 'z-10',
              )}
              style={{
                height: `${heightPct}%`,
                transform: isHovered ? 'scale(1.09)' : 'scale(1)',
                transformOrigin: 'left center',
                opacity: hoveredIndex !== null && !isHovered ? 0.55 : 1,
                transition:
                  'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms cubic-bezier(0.22, 1, 0.36, 1), background-color 200ms ease',
              }}
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex((prev) => (prev === index ? null : prev))}
            >
              <div className="mb-0.5 truncate text-xs font-semibold text-zinc-400">{stage.stage}</div>
              <div className="flex items-baseline gap-1.5">
                <div className="font-mono text-xl leading-none font-bold text-white tabular-nums">
                  <NumberFlow value={stage.count} />
                </div>
                <div className="font-mono text-xs font-medium text-zinc-500 tabular-nums">
                  {relativePercent.toFixed(1)}%
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="relative h-full flex-1">
        {data.map((stage, index) => {
          const relativePercent = (stage.count / (totalCount || 1)) * 100;
          const widthPercent = relativePercent;
          const isEvenRow = index % 2 === 1;

          const nextWidthPercent =
            index < data.length - 1
              ? (data[index + 1].count / (totalCount || 1)) * 100
              : widthPercent * 0.7;

          const topPositionPct = (index * 100) / data.length;
          const heightPct = 100 / data.length;
          const topIndent = (100 - widthPercent) / 2;
          const bottomIndent = (100 - nextWidthPercent) / 2;
          const isHovered = hoveredIndex === index;

          return (
            <div
              key={stage.stage}
              className={joinClasses(
                'absolute right-0 left-0 rounded-r-md',
                isEvenRow && 'border border-l-0 border-white/[0.06]',
                isHovered && 'z-10',
              )}
              style={{
                top: `${topPositionPct}%`,
                height: `${heightPct}%`,
                backgroundColor: isEvenRow ? 'rgba(255,255,255,0.02)' : 'transparent',
                opacity: hoveredIndex !== null && !isHovered ? 0.55 : 1,
                transition:
                  'opacity 320ms cubic-bezier(0.22, 1, 0.36, 1), background-color 200ms ease',
              }}
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex((prev) => (prev === index ? null : prev))}
            >
              <div
                className="h-full w-full"
                style={{
                  background: `radial-gradient(ellipse 130% 110% at 50% 50%, transparent 35%, rgba(0, 0, 0, 0.18) 100%), linear-gradient(180deg, color-mix(in srgb, ${stage.fill} 88%, white) 0%, ${stage.fill} 55%, color-mix(in srgb, ${stage.fill} 85%, black) 100%), ${stage.fill}`,
                  clipPath: `polygon(${topIndent}% 0%, ${100 - topIndent}% 0%, ${100 - bottomIndent}% 100%, ${bottomIndent}% 100%)`,
                  transform: isHovered ? 'scale(1.1)' : 'scale(1)',
                  transformOrigin: 'center',
                  filter: isHovered
                    ? `drop-shadow(0 14px 28px rgba(0, 0, 0, 0.5)) drop-shadow(0 0 22px ${stage.fill}66)`
                    : 'none',
                  transition:
                    'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), filter 320ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            </div>
          );
        })}

        {hoveredIndex !== null && <FunnelHoverDetails data={data} hoveredIndex={hoveredIndex} totalCount={totalCount} />}
      </div>
    </div>
  );
}

function FunnelHoverDetails({
  data,
  hoveredIndex,
  totalCount,
}: {
  data: Array<{ stage: string; count: number; fill: string }>;
  hoveredIndex: number;
  totalCount: number;
}) {
  const stage = data[hoveredIndex];
  const prev = hoveredIndex > 0 ? data[hoveredIndex - 1] : null;
  const heightPct = 100 / data.length;
  const topPct = hoveredIndex * heightPct + heightPct / 2;
  const relativePercent = (stage.count / (totalCount || 1)) * 100;
  const stageToStagePercent = prev ? (stage.count / (prev.count || 1)) * 100 : null;
  const dropOff = prev ? prev.count - stage.count : null;

  return (
    <div
      className="pointer-events-none absolute right-3 z-20 min-w-[180px] -translate-y-1/2 rounded-lg border border-white/[0.08] bg-black/85 px-3 py-2.5 shadow-xl backdrop-blur-md"
      style={{ top: `${topPct}%` }}
    >
      <div className="flex items-center gap-2">
        <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: stage.fill }} />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{stage.stage}</span>
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="font-mono text-xl leading-none font-bold text-white tabular-nums">
          {stage.count.toLocaleString()}
        </span>
        <span className="font-mono text-[11px] font-medium text-zinc-500 tabular-nums">
          {relativePercent.toFixed(1)}% of top
        </span>
      </div>
      {prev && dropOff !== null && stageToStagePercent !== null && (
        <div className="mt-2 border-t border-white/[0.06] pt-1.5 text-[11px]">
          <div className="flex justify-between gap-3 text-zinc-500">
            <span>from {prev.stage}</span>
            <span className="font-mono font-semibold text-zinc-200 tabular-nums">{stageToStagePercent.toFixed(1)}%</span>
          </div>
          <div className="flex justify-between gap-3 font-mono text-zinc-600 tabular-nums">
            <span>dropped</span>
            <span>{dropOff.toLocaleString()}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function PeakActivityHeatmap({ data, mode }: { data: ActivityHeatmapPoint[]; mode: '1h' | '3h' }) {
  const [tooltip, setTooltip] = useState<{ x: number; y: number; day: string; bucket: string; count: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  if (data.length === 0) {
    return <EmptyState label="No hourly activity yet" />;
  }

  const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const dayOrder = [1, 2, 3, 4, 5, 6, 0];
  const bucketSize = mode === '1h' ? 1 : 3;
  const bucketCount = 24 / bucketSize;
  const bucketLabels =
    mode === '3h'
      ? ['12a', '3a', '6a', '9a', '12p', '3p', '6p', '9p']
      : Array.from({ length: 24 }, (_, h) => {
          if (h === 0) return '12a';
          if (h === 12) return '12p';
          return h < 12 ? `${h}a` : `${h - 12}p`;
        });
  const bucketMap = new Map<string, number>();

  for (const point of data) {
    bucketMap.set(`${point.day}:${point.hour}`, point.count);
  }

  const bucketTotals = dayOrder.flatMap((day) =>
    Array.from({ length: bucketCount }).map((_, bucket) => {
      const hours = Array.from({ length: bucketSize }, (_, h) => bucket * bucketSize + h);
      return hours.reduce((sum, hour) => sum + (bucketMap.get(`${day}:${hour}`) ?? 0), 0);
    }),
  );
  const max = Math.max(1, ...bucketTotals);

  const shadeFor = (count: number) => {
    if (count === 0) return 'bg-white/[0.025]';
    const ratio = count / max;
    if (ratio < 0.2) return 'bg-cyan-950/50';
    if (ratio < 0.4) return 'bg-cyan-900/55';
    if (ratio < 0.6) return 'bg-cyan-700/60';
    if (ratio < 0.8) return 'bg-cyan-500/65';
    return 'bg-cyan-400/75';
  };

  const cellHeight = mode === '1h' ? 'h-3.5' : 'h-6';

  return (
    <div className="relative flex h-full flex-col" ref={containerRef}>
      <div
        className="grid flex-1 gap-[1px] content-start"
        style={{ gridTemplateColumns: `40px repeat(7, minmax(0,1fr))`, gridAutoRows: 'min-content' }}
        onMouseLeave={() => setTooltip(null)}
      >
        <div />
        {dayLabels.map((label) => (
          <div
            key={label}
            className="py-1 text-center text-[10px] font-medium text-zinc-500"
          >
            {label}
          </div>
        ))}

        {Array.from({ length: bucketCount }).map((_, bucket) => (
          <div key={bucket} className="contents">
            <div
              className={joinClasses(
                'flex items-center justify-center pr-2 text-[10px] font-medium text-zinc-500',
                cellHeight,
                mode === '1h' && bucket % 3 !== 0 && 'opacity-0',
              )}
            >
              {bucketLabels[bucket]}
            </div>
            {dayOrder.map((day, dayIdx) => {
              const hours = Array.from({ length: bucketSize }, (_, h) => bucket * bucketSize + h);
              const count = hours.reduce((sum, hour) => sum + (bucketMap.get(`${day}:${hour}`) ?? 0), 0);

              return (
                <div
                  key={`${bucket}-${day}`}
                  className={joinClasses(
                    'rounded-[2px] cursor-default transition-all duration-150 hover:scale-[1.18] hover:ring-1 hover:ring-white/20 hover:z-10 relative',
                    cellHeight,
                    shadeFor(count),
                  )}
                  onMouseEnter={(e) => {
                    const rect = containerRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    setTooltip({
                      x: e.clientX - rect.left,
                      y: e.clientY - rect.top,
                      day: dayLabels[dayIdx],
                      bucket: bucketLabels[bucket],
                      count,
                    });
                  }}
                  onMouseMove={(e) => {
                    const rect = containerRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    setTooltip((prev) => prev ? { ...prev, x: e.clientX - rect.left, y: e.clientY - rect.top } : prev);
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
      {tooltip && (() => {
        const tooltipWidth = 150;
        const containerWidth = containerRef.current?.clientWidth ?? 0;
        const flipLeft = tooltip.x + 12 + tooltipWidth > containerWidth;
        const left = flipLeft ? Math.max(0, tooltip.x - tooltipWidth - 12) : tooltip.x + 12;
        return (
          <div
            className="pointer-events-none absolute z-30 rounded-lg border border-white/[0.08] bg-[rgba(15,15,18,0.92)] px-3 py-2 text-xs shadow-xl backdrop-blur-md"
            style={{
              left,
              top: Math.max(0, tooltip.y - 56),
            }}
          >
            <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
              {tooltip.day} · {tooltip.bucket}
            </div>
            <div className="mt-0.5 text-zinc-200">
              <span className="font-mono">{tooltip.count.toLocaleString()}</span>
              <span className="ml-1 text-zinc-500">page views</span>
            </div>
          </div>
        );
      })()}
      <div className="mt-2 flex items-center justify-between px-3 pb-3 text-[11px] text-zinc-500">
        <span>Lower activity</span>
        <div className="flex items-center gap-[1px] overflow-hidden rounded-sm bg-black/30 p-[1px]">
          {['bg-white/[0.025]', 'bg-cyan-950/50', 'bg-cyan-900/55', 'bg-cyan-700/60', 'bg-cyan-500/65', 'bg-cyan-400/75'].map((shade) => (
            <span key={shade} className={joinClasses('h-2.5 w-5', shade)} />
          ))}
        </div>
        <span>Higher activity</span>
      </div>
    </div>
  );
}

function ScrollFade({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <ScrollShadow
      axes="vertical"
      size="md"
      intensity={0.8}
      fadeDistance={96}
      className="flex min-h-0 flex-1 flex-col"
      scrollClassName={joinClasses('flex-1 overflow-x-hidden overflow-y-auto', className)}
    >
      {children}
    </ScrollShadow>
  );
}

function EmptyState({ label }: { label: string }) {
  return <p className="py-8 text-center text-sm text-zinc-600">{label}</p>;
}
