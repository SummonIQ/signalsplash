'use client';

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart as RechartsLineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface LineConfig {
  dataKey: string;
  name: string;
  stroke: string;
  strokeDasharray?: string;
}

interface ChartAnnotation {
  date: string;
  label: string;
  color?: string | null;
}

interface LineChartProps {
  data: Array<Record<string, string | number | undefined> & { date: string }>;
  lines: LineConfig[];
  annotations?: ChartAnnotation[];
}

export function LineChart({ data, lines, annotations }: LineChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%" minHeight={140}>
      <RechartsLineChart data={data} margin={{ top: 12, right: 0, bottom: 0, left: -20 }}>
        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.08} vertical={false} />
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
        <YAxis
          tick={{ fontSize: 11, fill: '#71717a', fontFamily: 'var(--font-mono)' }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{ background: '#0f0f12', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, fontSize: 12 }}
          labelStyle={{ color: '#a1a1aa' }}
          itemStyle={{ color: '#e4e4e7' }}
          cursor={{ stroke: '#a1a1aa', strokeOpacity: 0.25 }}
          labelFormatter={(value) => {
            const v = String(value);
            const isHourly = v.length > 10;
            const date = isHourly ? new Date(v) : new Date(v + 'T00:00:00');
            return isHourly
              ? date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
              : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          }}
        />
        <Legend
          verticalAlign="top"
          align="right"
          height={22}
          wrapperStyle={{ fontSize: '12px' }}
          iconType="circle"
        />
        {lines.map((line) => (
          <Line
            key={line.dataKey}
            type="monotone"
            dataKey={line.dataKey}
            stroke={line.stroke}
            strokeWidth={2}
            strokeDasharray={line.strokeDasharray}
            dot={false}
            name={line.name}
          />
        ))}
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
      </RechartsLineChart>
    </ResponsiveContainer>
  );
}
