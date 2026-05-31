'use client';

import NumberFlow from '@number-flow/react';
import { ResponsiveContainer, Tooltip, Treemap as RechartsTreemap } from 'recharts';

interface TreemapProps {
  data: Array<{ name: string; value: number; fill: string }>;
}

interface CustomNodeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  name?: string;
  value?: number;
  fill?: string;
  total?: number;
}

function CustomNode(props: CustomNodeProps) {
  const { x = 0, y = 0, width = 0, height = 0, name, value = 0, fill = '#3f3f46', total = 1 } = props;
  if (width <= 0 || height <= 0) return null;
  const showLabel = width > 60 && height > 32;
  const pct = ((value / total) * 100).toFixed(1);
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={6}
        ry={6}
        fill={fill}
        fillOpacity={0.55}
        stroke="rgba(0,0,0,0.35)"
        strokeWidth={1.5}
      />
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={6}
        ry={6}
        fill="url(#treemap-shine)"
        fillOpacity={0.45}
        pointerEvents="none"
      />
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={6}
        ry={6}
        fill="url(#treemap-overlay)"
        pointerEvents="none"
      />
      {showLabel ? (
        <>
          <text x={x + 10} y={y + 18} fill="rgba(255,255,255,0.95)" fontSize={12} fontWeight={600}>
            {name}
          </text>
          <text
            x={x + 10}
            y={y + 36}
            fill="rgba(255,255,255,0.65)"
            fontSize={11}
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {value.toLocaleString()} · {pct}%
          </text>
        </>
      ) : null}
    </g>
  );
}

export function Treemap({ data }: TreemapProps) {
  const total = data.reduce((sum, d) => sum + d.value, 0) || 1;
  const dataWithTotal = data.map((d) => ({ ...d, total }));

  return (
    <ResponsiveContainer width="100%" height="100%" minHeight={140}>
      <RechartsTreemap
        data={dataWithTotal}
        dataKey="value"
        stroke="transparent"
        content={<CustomNode />}
      >
        <defs>
          <linearGradient id="treemap-shine" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.18)" />
            <stop offset="60%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
          <linearGradient id="treemap-overlay" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(0,0,0,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.28)" />
          </linearGradient>
        </defs>
        <Tooltip
          contentStyle={{
            background: 'rgba(15,15,18,0.92)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 10,
            fontSize: 12,
          }}
          labelStyle={{ color: '#a1a1aa' }}
          itemStyle={{ color: '#e4e4e7' }}
          formatter={(value) => <NumberFlow value={Number(value) || 0} />}
        />
      </RechartsTreemap>
    </ResponsiveContainer>
  );
}
