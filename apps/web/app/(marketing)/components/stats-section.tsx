'use client';

import { useEffect, useState } from 'react';

function fmtNum(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M+`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K+`;
  return n.toLocaleString();
}

function useCountUp(target: number | null, duration = 1400) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (target === null) return;
    setValue(0);
    const start = performance.now();
    let raf: number;
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 4);
      setValue(Math.round(eased * target));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

const REAL_STATS = [
  { key: 'sdk', value: '8KB', label: 'SDK bundle size', sub: 'gzipped' },
  { key: 'latency', value: '<50ms', label: 'Ingestion latency', sub: 'p99' },
  { key: 'uptime', value: '99.9%', label: 'Uptime', sub: 'rolling 30 days' },
];

export function StatsSection() {
  const [data, setData] = useState<{ totalPageViews: number; uniqueVisitors: number; totalSessions: number; appCount: number } | null>(null);

  useEffect(() => {
    fetch('/api/platform-stats').then(r => r.json()).then(setData).catch(() => {});
  }, []);

  const pvCount = useCountUp(data?.totalPageViews ?? null);
  const uvCount = useCountUp(data?.uniqueVisitors ?? null);
  const sessionCount = useCountUp(data?.totalSessions ?? null);

  return (
    <section className="py-24 px-6">
      <div className="mx-auto max-w-6xl">
        <div className="relative overflow-hidden rounded-3xl border border-white/[0.06] bg-gradient-to-br from-white/[0.03] to-white/[0.01] p-12">
          {/* Background glow */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-400/4 blur-3xl" />
          </div>

          <div className="relative">
            <div className="mb-12 text-center">
              <p className="mb-3 text-sm font-medium uppercase tracking-widest text-cyan-400">
                Built for production
              </p>
              <h2 className="text-3xl font-bold text-white sm:text-4xl">
                Numbers that speak for themselves
              </h2>
            </div>

            {/* Real live stats */}
            <div className="mb-4 grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-white/[0.04] bg-white/[0.02]">
              <div className="flex flex-col items-center px-6 py-8 text-center">
                <p className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  {data ? fmtNum(pvCount) : '—'}
                </p>
                <p className="mt-2 text-sm font-medium text-zinc-300">Page views tracked</p>
                <p className="mt-1 text-xs text-zinc-600">all-time across all apps</p>
              </div>
              <div className="flex flex-col items-center px-6 py-8 text-center">
                <p className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  {data ? fmtNum(uvCount) : '—'}
                </p>
                <p className="mt-2 text-sm font-medium text-zinc-300">Unique visitors</p>
                <p className="mt-1 text-xs text-zinc-600">all-time across all apps</p>
              </div>
              <div className="flex flex-col items-center px-6 py-8 text-center">
                <p className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  {data ? fmtNum(sessionCount) : '—'}
                </p>
                <p className="mt-2 text-sm font-medium text-zinc-300">Sessions recorded</p>
                <p className="mt-1 text-xs text-zinc-600">all-time across all apps</p>
              </div>
            </div>

            {/* Platform stats */}
            <div className="grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-white/[0.04] bg-white/[0.02]">
              {REAL_STATS.map((stat) => (
                <div key={stat.key} className="flex flex-col items-center px-6 py-8 text-center">
                  <p className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                    {stat.value}
                  </p>
                  <p className="mt-2 text-sm font-medium text-zinc-300">{stat.label}</p>
                  <p className="mt-1 text-xs text-zinc-600">{stat.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
