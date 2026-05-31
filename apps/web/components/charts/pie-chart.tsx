'use client';

import NumberFlow from '@number-flow/react';
import { Cell, Pie, PieChart as RechartsPieChart, ResponsiveContainer, Tooltip } from 'recharts';

interface PieChartProps {
  data: { name: string; value: number; fill: string }[];
}

export function PieChart({ data }: PieChartProps) {
  const total = data.reduce((sum, d) => sum + d.value, 0);

  return (
    <div className="flex h-full flex-col">
      <div className="relative">
        <ResponsiveContainer width="100%" height={150}>
          <RechartsPieChart>
            <defs>
              {data.map((entry, index) => (
                <linearGradient key={entry.name} id={`pieGrad-${index}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={entry.fill} stopOpacity={0.95} />
                  <stop offset="100%" stopColor={entry.fill} stopOpacity={0.55} />
                </linearGradient>
              ))}
            </defs>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={48}
              outerRadius={70}
              paddingAngle={2}
              cornerRadius={4}
              dataKey="value"
              stroke="rgba(0,0,0,0.4)"
              strokeWidth={1}
            >
              {data.map((entry, index) => (
                <Cell key={entry.name} fill={`url(#pieGrad-${index})`} />
              ))}
            </Pie>
            <Tooltip
              wrapperStyle={{ zIndex: 20, outline: 'none' }}
              contentStyle={{
                background: 'rgba(15,15,18,0.92)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: 10,
                fontSize: 12,
                backdropFilter: 'blur(8px)',
              }}
              labelStyle={{ color: '#a1a1aa' }}
              itemStyle={{ color: '#e4e4e7' }}
            />
          </RechartsPieChart>
        </ResponsiveContainer>
        {total > 0 ? (
          <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center">
            <span className="font-mono text-lg font-semibold text-white">
              <NumberFlow value={total} />
            </span>
            <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-zinc-500">total</span>
          </div>
        ) : null}
      </div>
      <ul className="mt-4 space-y-2">
        {data.map((d) => {
          const pct = total ? (d.value / total) * 100 : 0;
          return (
            <li key={d.name} className="flex items-center gap-3 text-sm">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: d.fill }} aria-hidden />
              <span className="min-w-0 flex-1 truncate text-zinc-200">{d.name}</span>
              <span className="shrink-0 font-mono text-xs text-zinc-500">
                <NumberFlow value={pct} format={{ maximumFractionDigits: 1 }} suffix="%" />
              </span>
              <span className="w-12 shrink-0 text-right font-mono text-sm text-zinc-300">
                <NumberFlow value={d.value} />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
