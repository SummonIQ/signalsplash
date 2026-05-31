'use client';

import {
  Area,
  AreaChart as RechartsAreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface ChartAnnotation {
  date: string;
  label: string;
  color?: string | null;
}

interface AreaChartProps {
  data: { date: string; views: number; visitors: number }[];
  annotations?: ChartAnnotation[];
}

export function AreaChart({ data, annotations }: AreaChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%" minHeight={140}>
      <RechartsAreaChart data={data} margin={{ top: 12, right: 0, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.2} />
            <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="visitorsGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#a78bfa" stopOpacity={0.15} />
            <stop offset="95%" stopColor="#a78bfa" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 11, fill: '#71717a', fontFamily: 'var(--font-mono)' }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(value: string) => {
            const isHourly = value.length > 10;
            const date = isHourly ? new Date(value) : new Date(value + 'T00:00:00');
            return isHourly
              ? date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
              : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          }}
        />
        <YAxis tick={{ fontSize: 11, fill: '#71717a', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
        <Tooltip
          contentStyle={{ background: '#0f0f12', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, fontSize: 12 }}
          labelStyle={{ color: '#a1a1aa' }}
          labelFormatter={(value) => {
            const v = String(value);
            const isHourly = v.length > 10;
            const date = isHourly ? new Date(v) : new Date(v + 'T00:00:00');
            return isHourly
              ? date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
              : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          }}
        />
        <Area type="monotone" dataKey="views" stroke="#22d3ee" strokeWidth={2} fill="url(#viewsGrad)" />
        <Area type="monotone" dataKey="visitors" stroke="#a78bfa" strokeWidth={1.5} strokeDasharray="4 2" fill="url(#visitorsGrad)" />
        {(annotations ?? []).map((ann, idx) => (
          <ReferenceLine
            key={`${ann.date}-${idx}`}
            x={ann.date}
            stroke={ann.color ?? '#fbbf24'}
            strokeDasharray="3 3"
            strokeOpacity={0.7}
            label={{ value: ann.label, position: 'top', fill: ann.color ?? '#fbbf24', fontSize: 10, fontFamily: 'var(--font-mono)' }}
          />
        ))}
      </RechartsAreaChart>
    </ResponsiveContainer>
  );
}
