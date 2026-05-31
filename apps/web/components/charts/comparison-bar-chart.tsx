'use client';

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AppConfig } from '@/lib/dashboard/apps';

const APP_COLORS: Record<string, string> = {
  signalsplash: '#22d3ee', // cyan
  budgetbloom: '#34d399',  // emerald
  grabbatime: '#a78bfa',   // violet
  'gimme-job': '#fbbf24',  // amber
  maczen: '#fb7185',       // rose
  winzen: '#60a5fa',       // blue
  summoniq: '#f472b6',     // pink
  summonflow: '#f97316',   // orange
  bizfoo: '#84cc16',       // lime
};

interface ComparisonBarChartProps {
  data: (Record<string, number> & { date: string; total: number })[];
  apps: AppConfig[];
}

export function ComparisonBarChart({ data, apps }: ComparisonBarChartProps) {
  // Earliest day each app first showed any traffic — used to hide projects
  // from the tooltip on dates before they were set up in SignalSplash.
  const firstActiveByApp: Record<string, string | null> = {};
  for (const app of apps) {
    let firstDate: string | null = null;
    for (const row of data) {
      const value = row[app.id];
      if (typeof value === 'number' && value > 0) {
        firstDate = row.date;
        break;
      }
    }
    firstActiveByApp[app.id] = firstDate;
  }

  return (
    <div className="relative h-full w-full">
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 z-0 w-10 bg-black/30" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-9 bg-black/30" />
      <ResponsiveContainer width="100%" height="100%" minHeight={140}>
      <BarChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
        <defs>
          {apps.map((app) => {
            const fill = APP_COLORS[app.id] ?? '#6b7280';
            return (
              <linearGradient key={app.id} id={`barGrad-${app.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={fill} stopOpacity={0.95} />
                <stop offset="100%" stopColor={fill} stopOpacity={0.55} />
              </linearGradient>
            );
          })}
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 11, fill: '#71717a', fontFamily: 'var(--font-mono)' }}
          axisLine={false}
          tickLine={false}
          tickMargin={8}
          minTickGap={24}
        />
        <YAxis
          tick={{ fontSize: 11, fill: '#71717a', fontFamily: 'var(--font-mono)' }}
          axisLine={false}
          tickLine={false}
          width={32}
          tickMargin={6}
          allowDecimals={false}
        />
        <Tooltip
          cursor={{ fill: 'rgba(255,255,255,0.025)' }}
          content={(props) => <ComparisonTooltip {...props} apps={apps} firstActiveByApp={firstActiveByApp} />}
        />
        <Legend
          wrapperStyle={{ fontSize: 11, color: '#a1a1aa', paddingTop: 8 }}
          iconType="circle"
          iconSize={8}
        />
        {apps.map((app, index) => (
          <Bar
            key={app.id}
            dataKey={app.id}
            name={app.name}
            fill={`url(#barGrad-${app.id})`}
            stackId="a"
            radius={index === apps.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
    </div>
  );
}

interface ComparisonTooltipProps {
  active?: boolean;
  label?: string | number;
  payload?: ReadonlyArray<{
    dataKey?: string | number | ((obj: unknown) => unknown);
    value?: string | number | ReadonlyArray<string | number>;
  }>;
  apps: AppConfig[];
  firstActiveByApp: Record<string, string | null>;
}

function ComparisonTooltip({ active, label, payload, apps, firstActiveByApp }: ComparisonTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  // Order matches the stacked bar (bottom → top): iterate apps in declaration order.
  // Reverse so the visually-top bar segment shows first in the tooltip.
  const orderedApps = [...apps].reverse();
  const valueByAppId = new Map<string, number>();
  for (const entry of payload) {
    if (typeof entry.dataKey === 'string' && typeof entry.value === 'number') {
      valueByAppId.set(entry.dataKey, entry.value);
    }
  }

  const labelText = typeof label === 'string' || typeof label === 'number' ? String(label) : null;
  const currentDate = labelText;

  return (
    <div
      className="rounded-[10px] border border-white/[0.08] bg-[rgba(15,15,18,0.92)] px-3 py-2.5 text-xs backdrop-blur-md"
      style={{ boxShadow: '0 12px 32px rgba(0,0,0,0.45)' }}
    >
      {labelText && <p className="mb-1.5 text-[11px] text-zinc-400">{labelText}</p>}
      <ul className="space-y-1">
        {orderedApps.map((app) => {
          const value = valueByAppId.get(app.id);
          if (value === undefined) return null;
          // Skip projects that hadn't been added to SignalSplash yet on this date.
          const firstActive = firstActiveByApp[app.id];
          if (!firstActive) return null;
          if (currentDate && currentDate < firstActive) return null;
          const color = APP_COLORS[app.id] ?? '#6b7280';
          return (
            <li key={app.id} className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: color }}
              />
              <span className="flex-1 text-zinc-200">{app.name}</span>
              <span className="font-mono tabular-nums text-zinc-300">{value.toLocaleString()}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
