export type Environment = 'prod' | 'test';

export interface AppConfig {
  id: string;
  name: string;
  description: string;
  color: string; // tailwind color name for dot indicator
  domains: string[];
  health: 'healthy' | 'degraded' | 'mixed';
  endpoints: {
    prod: string;
    test: string;
  };
}

export const APPS: AppConfig[] = [
  {
    id: 'signalsplash',
    name: 'SignalSplash',
    description: 'Analytics platform - this app',
    color: 'cyan',
    domains: ['signalsplash.com'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'budgetbloom',
    name: 'BudgetBloom',
    description: 'Personal finance app',
    color: 'emerald',
    domains: ['budgetbloom.app'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'grabbatime',
    name: 'GrabbaTime',
    description: 'Time tracking app',
    color: 'violet',
    domains: ['grabbatime.com'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'gimme-job',
    name: 'Gimme Job',
    description: 'AI job search platform',
    color: 'amber',
    domains: ['gimmejob.com'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'maczen',
    name: 'MacZen',
    description: 'Mac productivity app',
    color: 'rose',
    domains: ['maczen.app'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'winzen',
    name: 'WinZen',
    description: 'Windows productivity app',
    color: 'blue',
    domains: ['winzen.app'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'summoniq',
    name: 'SummonIQ',
    description: 'AI assistant platform',
    color: 'pink',
    domains: ['summoniq.com'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'summonflow',
    name: 'SummonFlow',
    description: 'Realtime channel orchestration',
    color: 'teal',
    domains: ['summonflow.com'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'appsummon',
    name: 'AppSummon',
    description: 'Subscription bundle for the SummonIQ app collection',
    color: 'amber',
    domains: ['appsummon.com'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'bizfoo',
    name: 'Bizfoo',
    description: 'Storefront and product management platform',
    color: 'emerald',
    domains: ['bizfoo.com'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'margin-marketing',
    name: 'Margin Marketing',
    description: 'Marketing site for Margin',
    color: 'fuchsia',
    domains: ['margin.sh'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'tech-lead-toolkit',
    name: 'Tech Lead Toolkit',
    description: 'Tools for engineering leaders',
    color: 'blue',
    domains: ['techleadtoolkit.com'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'cleos-club',
    name: "Cleo's Club",
    description: 'Learning app for kids and families',
    color: 'violet',
    domains: ['cleosclub.com'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'bright-and-early',
    name: 'Bright and Early',
    description: 'Personal site and project lab',
    color: 'amber',
    domains: ['bright-and-early.dev'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'plavement',
    name: 'Plavement',
    description: 'Production readiness and issue tracking',
    color: 'emerald',
    domains: ['plavement.com'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'tuniq',
    name: 'Tuniq',
    description: 'Secure desktop tunnels for local services',
    color: 'cyan',
    domains: ['tuniq.dev'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'ganker',
    name: 'Ganker',
    description: 'Unified scraper workspace',
    color: 'rose',
    domains: ['ganker.app'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'snoopi',
    name: 'Snoopi',
    description: 'Ambient context and activity capture',
    color: 'pink',
    domains: ['snoopi.app'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'focusfu',
    name: 'FocusFu',
    description: 'macOS workspace switching, built for focus',
    color: 'amber',
    domains: ['focusfu.com'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'applab',
    name: 'AppLab',
    description: 'Local-first app builder studio',
    color: 'violet',
    domains: ['applab.io'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
  {
    id: 'vibn',
    name: 'Vibn',
    description: 'Local-first AI agent for your desktop',
    color: 'cyan',
    domains: ['vibn.dev'],
    health: 'healthy',
    endpoints: {
      prod: 'https://api.signalsplash.com',
      test: 'http://localhost:20030',
    },
  },
];

export const APP_MAP = Object.fromEntries(APPS.map((a) => [a.id, a])) as Record<string, AppConfig>;

export const ALL_APPS_ID = '__all__';
export const ALL_APPS: AppConfig = {
  id: '__all__',
  name: 'All Projects',
  description: 'Aggregate view across all apps',
  color: 'zinc',
  domains: [`signalsplash.com + ${Math.max(APPS.length - 1, 0)} more`],
  health: 'mixed',
  endpoints: { prod: 'https://api.signalsplash.com', test: 'http://localhost:20030' },
};
export const APPS_WITH_ALL: AppConfig[] = [ALL_APPS, ...APPS];

export type Timeframe = '15m' | '1h' | 'today' | '1d' | '7d' | '30d' | 'all';

export const TIMEFRAME_LABELS: Record<Timeframe, string> = {
  '15m': '15m',
  '1h': '1h',
  today: 'Today',
  '1d': '24h',
  '7d': '7d',
  '30d': '30d',
  all: 'All',
};
