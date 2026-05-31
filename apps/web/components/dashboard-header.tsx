'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { TimeframeSelector } from './timeframe-selector';
import { parseTimeframeParam } from '@/lib/dashboard/params';
import type { Timeframe } from '@/lib/dashboard/apps';

function HeaderContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tf = parseTimeframeParam(searchParams.get('tf') ?? undefined) as Timeframe;
  const showTimeframe =
    pathname.endsWith('/overview') ||
    pathname.endsWith('/sessions') ||
    pathname.endsWith('/users') ||
    pathname.endsWith('/sources') ||
    pathname.endsWith('/web-vitals');

  if (!showTimeframe) return null;

  return (
    <div className="absolute right-[30px] top-6 z-10 flex items-center justify-end gap-3">
      <TimeframeSelector currentTf={tf} />
    </div>
  );
}

export function DashboardPageControls() {
  return (
    <Suspense fallback={
      <div className="absolute right-[30px] top-6 z-10 flex items-center justify-end gap-3">
        <div className="h-8 w-40 rounded-lg bg-white/[0.03]" />
      </div>
    }>
      <HeaderContent />
    </Suspense>
  );
}
