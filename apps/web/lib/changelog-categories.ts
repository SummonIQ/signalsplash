import {
  BarChart3,
  Bug,
  Globe,
  Package,
  Rocket,
  ScrollText,
  Settings,
  Sparkles,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

export type ChangelogEntry = {
  title: string;
  description: string;
  size?: 'major' | 'minor';
};

type CategoryConfig = {
  label: string;
  icon: LucideIcon;
  iconClass: string;
  iconTileClass: string;
  badgeClass: string;
  glow: string;
  keywords: string[];
};

const CATEGORIES: CategoryConfig[] = [
  {
    label: 'Bug',
    icon: Bug,
    iconClass: 'text-rose-400/86',
    iconTileClass: 'border-rose-500/20 bg-rose-950/40',
    badgeClass: 'border-rose-500/20 bg-rose-950/30 text-rose-400',
    glow: 'rgba(244,63,94,0.12)',
    keywords: ['fix', 'bug', 'repair', 'missing', 'broken', 'error', 'resolve', 'patch'],
  },
  {
    label: 'Analytics',
    icon: BarChart3,
    iconClass: 'text-cyan-400/86',
    iconTileClass: 'border-cyan-500/20 bg-cyan-950/40',
    badgeClass: 'border-cyan-500/20 bg-cyan-950/30 text-cyan-400',
    glow: 'rgba(34,211,238,0.12)',
    keywords: ['analytics', 'dashboard', 'chart', 'metric', 'stat', 'data', 'report', 'view', 'session'],
  },
  {
    label: 'SDK',
    icon: Package,
    iconClass: 'text-violet-400/86',
    iconTileClass: 'border-violet-500/20 bg-violet-950/40',
    badgeClass: 'border-violet-500/20 bg-violet-950/30 text-violet-400',
    glow: 'rgba(167,139,250,0.12)',
    keywords: ['sdk', 'package', 'npm', 'version', 'client', 'library'],
  },
  {
    label: 'Infrastructure',
    icon: Settings,
    iconClass: 'text-amber-400/86',
    iconTileClass: 'border-amber-500/20 bg-amber-950/40',
    badgeClass: 'border-amber-500/20 bg-amber-950/30 text-amber-400',
    glow: 'rgba(251,191,36,0.12)',
    keywords: ['deploy', 'vercel', 'neon', 'db', 'database', 'ssl', 'domain', 'prod', 'production', 'config'],
  },
  {
    label: 'Feature',
    icon: Sparkles,
    iconClass: 'text-emerald-400/86',
    iconTileClass: 'border-emerald-500/20 bg-emerald-950/40',
    badgeClass: 'border-emerald-500/20 bg-emerald-950/30 text-emerald-400',
    glow: 'rgba(52,211,153,0.12)',
    keywords: [],
  },
];

export function getEntryCategory(entry: ChangelogEntry): CategoryConfig {
  const text = (entry.title + ' ' + entry.description).toLowerCase();
  for (const cat of CATEGORIES) {
    if (cat.keywords.some((kw) => text.includes(kw))) return cat;
  }
  return CATEGORIES[CATEGORIES.length - 1];
}

export function isBugEntry(entry: ChangelogEntry): boolean {
  return getEntryCategory(entry).label === 'Bug';
}

export function isMinorEntry(entry: ChangelogEntry): boolean {
  if (entry.size === 'minor') return true;
  if (entry.size === 'major') return false;

  const category = getEntryCategory(entry);
  if (category.label === 'Bug') return true;

  const title = entry.title.toLowerCase();
  if (
    title.startsWith('updated ') ||
    title.startsWith('tweaked ') ||
    title.startsWith('adjusted ') ||
    title.startsWith('tiny ') ||
    title.startsWith('small ')
  ) {
    return true;
  }

  return false;
}
