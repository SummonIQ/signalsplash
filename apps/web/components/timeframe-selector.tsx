'use client';

import { TIMEFRAME_LABELS, type Timeframe } from '@/lib/dashboard/apps';
import { useUpdateParam } from '@/lib/dashboard/use-update-param';

export function TimeframeSelector({
  currentTf,
  className = '',
}: {
  currentTf: Timeframe;
  className?: string;
}) {
  const updateParam = useUpdateParam();

  return (
    <div className={`flex items-center gap-1 rounded-lg border border-white/[0.08] bg-black/25 p-1 ${className}`.trim()}>
      {(Object.keys(TIMEFRAME_LABELS) as Timeframe[]).map((tf) => (
        <button
          key={tf}
          onClick={() => updateParam('tf', tf)}
          className={`rounded-md px-3 text-xs font-medium transition-all ${
            currentTf === tf
              ? 'border-x-0 border-b-0 border-t border-t-white/20 bg-white/10 py-0.5 text-white shadow-[0_10px_24px_rgba(0,0,0,0.35)]'
              : 'py-1 text-zinc-500 hover:text-zinc-300'
          }`}
        >
          {TIMEFRAME_LABELS[tf]}
        </button>
      ))}
    </div>
  );
}
