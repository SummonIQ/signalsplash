'use client';

import NumberFlow from '@number-flow/react';
import { PolarAngleAxis, RadialBar, RadialBarChart, ResponsiveContainer } from 'recharts';

interface RadialGaugeProps {
  value: number;
  max?: number;
  label?: string;
  color?: string;
  suffix?: string;
}

export function RadialGauge({ value, max = 100, label, color = '#fb7185', suffix = '%' }: RadialGaugeProps) {
  const clamped = Math.max(0, Math.min(value, max));
  const data = [{ name: 'value', value: clamped, fill: color }];

  return (
    <div className="relative h-full w-full">
      <ResponsiveContainer width="100%" height="100%" minHeight={120}>
        <RadialBarChart
          data={data}
          innerRadius="78%"
          outerRadius="100%"
          startAngle={90}
          endAngle={-270}
        >
          <defs>
            <linearGradient id="gauge-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={1} />
              <stop offset="100%" stopColor={color} stopOpacity={0.55} />
            </linearGradient>
          </defs>
          <PolarAngleAxis type="number" domain={[0, max]} tick={false} axisLine={false} />
          <RadialBar
            background={{ fill: 'rgba(255,255,255,0.04)' }}
            dataKey="value"
            cornerRadius={20}
            fill="url(#gauge-grad)"
          />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="font-mono text-2xl font-bold text-white tabular-nums">
          <NumberFlow value={clamped} format={{ maximumFractionDigits: 0 }} />
          <span className="text-zinc-500">{suffix}</span>
        </span>
        {label ? <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">{label}</span> : null}
      </div>
    </div>
  );
}
