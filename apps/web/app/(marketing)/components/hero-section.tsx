'use client';

import Link from 'next/link';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import NumberFlow, { NumberFlowGroup } from '@number-flow/react';

import { DotWaveHero } from './dot-wave-hero';

function fmtNum(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M+`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K+`;
  return n.toLocaleString();
}

function formatTrend(delta: number) {
  const prefix = delta > 0 ? '+' : delta < 0 ? '−' : '';
  return `${prefix}${Math.abs(delta).toFixed(1)}%`;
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

function useTicker(start: number, step = 3, interval = 2800) {
  const [value, setValue] = useState(start);
  useEffect(() => {
    const id = setInterval(() => {
      setValue(v => v + Math.floor(Math.random() * step + 1));
    }, interval);
    return () => clearInterval(id);
  }, [step, interval]);
  return value;
}

function waveY(xFrac: number, phase: number): number {
  return (
    0.60
    - 0.21 * Math.sin(xFrac * Math.PI * 2 + phase)
    - 0.09 * Math.sin(xFrac * Math.PI * 3.7 + phase * 1.5)
    - 0.04 * Math.sin(xFrac * Math.PI * 7.1 - phase * 0.7)
    + 0.015 * Math.sin(xFrac * Math.PI * 13.3 + phase * 2.1)
  );
}

function waveY2(xFrac: number, phase: number): number {
  return (
    0.76
    - 0.11 * Math.sin(xFrac * Math.PI * 2 + phase + 1.1)
    - 0.05 * Math.sin(xFrac * Math.PI * 4.1 + phase * 1.3)
  );
}

export function HeroSection() {
  const chartRef = useRef<HTMLCanvasElement>(null);
  const [stats, setStats] = useState<{ totalPageViews: number; uniqueVisitors: number; appCount: number } | null>(null);

  useEffect(() => {
    fetch('/api/platform-stats').then(r => r.json()).then(setStats).catch(() => {});
  }, []);

  const pvCount = useCountUp(stats?.totalPageViews ?? null);
  const uvCount = useCountUp(stats?.uniqueVisitors ?? null);

  const [mockPV, setMockPV] = useState({ value: 9284, delta: 0.4 });
  const [mockUV, setMockUV] = useState({ value: 2438, delta: 0.2 });
  const [mockSessions, setMockSessions] = useState({ value: 3471, delta: 0.3 });
  const cardFlowTiming = {
    transformTiming: { duration: 900, easing: 'ease-out' as const },
    spinTiming: { duration: 900, easing: 'ease-out' as const },
  };

  // Chart canvas — realistic wave + drives mock stat numbers
  useEffect(() => {
    const canvas = chartRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    const CYCLE = 22000;
    const start = performance.now();
    let lastPVUpdate = 0;
    let lastUVUpdate = 0;
    let lastSessionsUpdate = 0;
    const nudgeToward = (current: number, target: number, maxStep: number) => {
      const delta = target - current;
      if (Math.abs(delta) <= 1) return target;
      const step = Math.max(1, Math.min(maxStep, Math.round(Math.abs(delta) * 0.12)));
      return current + Math.sign(delta) * step;
    };
    const trendDelta = (current: number, next: number, scale = 6) => {
      if (current === next) return 0;
      const pct = (Math.abs(next - current) / Math.max(current, 1)) * 100 * scale;
      return Math.min(1.9, Math.max(0.1, Number(pct.toFixed(1)))) * Math.sign(next - current);
    };

    function draw(now: number) {
      if (!ctx || !canvas) return;
      const W = canvas.offsetWidth;
      const H = canvas.offsetHeight;
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }

      const phase = (now - start) / CYCLE * Math.PI * 2;
      ctx.clearRect(0, 0, W, H);

      const N = 100;
      const pts: [number, number][] = [];
      const pts2: [number, number][] = [];
      for (let i = 0; i <= N; i++) {
        const xFrac = i / N;
        pts.push([xFrac * W, waveY(xFrac, phase) * H]);
        pts2.push([xFrac * W, waveY2(xFrac, phase) * H]);
      }

      // Fill gradient
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, 'rgba(34,211,238,0.22)');
      grad.addColorStop(1, 'rgba(34,211,238,0)');
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2;
        const my = (pts[i][1] + pts[i + 1][1]) / 2;
        ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
      }
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Cyan stroke
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2;
        const my = (pts[i][1] + pts[i + 1][1]) / 2;
        ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
      }
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.setLineDash([]);
      ctx.stroke();

      // Violet dashed secondary line
      ctx.beginPath();
      ctx.moveTo(pts2[0][0], pts2[0][1]);
      for (let i = 1; i < pts2.length - 1; i++) {
        const mx = (pts2[i][0] + pts2[i + 1][0]) / 2;
        const my = (pts2[i][1] + pts2[i + 1][1]) / 2;
        ctx.quadraticCurveTo(pts2[i][0], pts2[i][1], mx, my);
      }
      ctx.setLineDash([6, 3]);
      ctx.strokeStyle = 'rgba(167,139,250,0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      // Staggered stat updates — smaller, more realistic steps toward the current wave
      if (now - lastPVUpdate > 5200) {
        lastPVUpdate = now;
        const norm = 1 - waveY(0.88, phase);
        const target = Math.round(8400 + norm * 1800);
        setMockPV((current) => {
          const next = nudgeToward(current.value, target, 18);
          return { value: next, delta: trendDelta(current.value, next, 5) };
        });
      }
      if (now - lastUVUpdate > 6200) {
        lastUVUpdate = now;
        const norm = 1 - waveY(0.55, phase);
        const target = Math.round(2100 + norm * 600);
        setMockUV((current) => {
          const next = nudgeToward(current.value, target, 8);
          return { value: next, delta: trendDelta(current.value, next, 8) };
        });
      }
      if (now - lastSessionsUpdate > 7200) {
        lastSessionsUpdate = now;
        const norm = 1 - waveY(0.22, phase);
        const target = Math.round(3200 + norm * 900);
        setMockSessions((current) => {
          const next = nudgeToward(current.value, target, 10);
          return { value: next, delta: trendDelta(current.value, next, 7) };
        });
      }

      animId = requestAnimationFrame(draw);
    }

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <section className="relative pb-32! min-h-screen overflow-hidden -mt-12 pt-36 pb-24 sm:-mt-12 sm:pt-44">
      {/* Dot-wave background — ported from applab/apps/desktop's
          hero-backgrounds. Replaces the prior floating-points network
          canvas + grid overlay. Glow orbs intentionally kept; they
          add depth on top of the dot grid. */}
      <DotWaveHero />

      {/* Glow orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute left-1/2 top-1/3 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-400/5 blur-3xl" />
        <div className="absolute right-0 top-1/4 h-80 w-80 rounded-full bg-violet-500/6 blur-3xl" />
        <div className="absolute bottom-32 left-0 h-64 w-64 rounded-full bg-cyan-400/4 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl px-6">
        {/* Badge */}
        <div className="mb-8 flex justify-center animate-fade-up" style={{ animationDelay: '0ms' }}>
          <div className="inline-flex items-center gap-3 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
            <div className="flex items-center gap-1.5">
              <span className="rounded-md bg-cyan-400/10 px-1.5 pb-px pt-0 text-xs font-semibold text-cyan-400/70">Web</span>
              <span className="rounded-md bg-violet-400/10 px-1.5 pb-px pt-0 text-xs font-semibold text-violet-400/70">User</span>
              <span className="rounded-md bg-pink-400/10 px-1.5 pb-px pt-0 text-xs font-semibold text-pink-400/70">Product</span>
            </div>
          </div>
        </div>

        {/* Headline */}
        <div className="text-center">
          <h1
            className="animate-fade-up mx-auto max-w-4xl text-5xl font-bold leading-[1.1] tracking-tight text-white sm:text-6xl lg:text-7xl"
            style={{ animationDelay: '80ms' }}
          >
            The analytics platform
            <br />
            <span className="gradient-text">that doesn't make you choose.</span>
          </h1>

          <p
            className="animate-fade-up mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-zinc-400 sm:text-xl"
            style={{ animationDelay: '160ms' }}
          >
            Web analytics, user analytics, and product analytics — seamlessly unified.
            One SDK. One dashboard. Zero compromises.
          </p>

          {/* CTAs */}
          <div
            className="animate-fade-up mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row"
            style={{ animationDelay: '240ms' }}
          >
            <Link
              href="/signup"
              className="group relative overflow-hidden inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-cyan-300 to-cyan-500 px-8 py-3.5 text-base font-semibold text-zinc-900 transition-all hover:opacity-90 hover:shadow-[0_0_32px_rgba(34,211,238,0.35)]"
            >
              <span className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-br from-white/25 to-black/10" />
              Start for free
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link
              href="https://docs.signalsplash.com"
              className="inline-flex items-center gap-2 rounded-xl bg-white/5 px-8 py-3.5 text-base font-medium text-white transition-all hover:bg-white/10"
            >
              View docs
              <ChevronRight className="h-4 w-4 text-zinc-400" />
            </Link>
          </div>

          <p
            className="animate-fade-up mt-4 text-sm text-zinc-500"
            style={{ animationDelay: '300ms' }}
          >
            No credit card required · 14-day free trial
          </p>
        </div>

        {/* Dashboard preview */}
        <div
          className="animate-fade-up mx-auto mt-14 max-w-5xl"
          style={{ animationDelay: '400ms' }}
        >
          {/* Multicolor glow — saturated + darker. Bumps alpha on the
              base gradient stops (so the hues read as real cyan/
              violet/pink instead of pastel mist), wraps in a higher
              opacity, and adds a second deeper-blur layer with deeper
              hues so the glow has depth instead of a flat smear. */}
          <div className="relative">
            <div
              className="pointer-events-none absolute -inset-px rounded-2xl opacity-[0.34] blur-3xl"
              style={{
                background:
                  'linear-gradient(135deg, rgba(8,145,178,0.75) 0%, rgba(91,33,182,0.7) 50%, rgba(157,23,77,0.7) 100%)',
              }}
            />
            <div
              className="pointer-events-none absolute -inset-1 rounded-2xl opacity-[0.26] blur-2xl"
              style={{
                background:
                  'linear-gradient(135deg, rgba(34,211,238,0.6) 0%, rgba(167,139,250,0.55) 50%, rgba(244,114,182,0.55) 100%)',
              }}
            />
          <div className="gradient-border relative rounded-2xl bg-[#0f0f12] p-1 shadow-[0_0_120px_rgba(34,211,238,0.068),0_0_60px_rgba(167,139,250,0.056)]">
            <div className="rounded-xl bg-[#0a0a0d] p-6">

              {/* Mock dashboard header */}
              <div className="mb-6 flex items-center justify-between gap-3 overflow-hidden">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="h-3 w-3 shrink-0 rounded-full bg-red-500/70" />
                  <div className="h-3 w-3 shrink-0 rounded-full bg-yellow-500/70" />
                  <div className="h-3 w-3 shrink-0 rounded-full bg-green-500/70" />
                  <div className="ml-4 h-6 w-40 max-w-[45%] rounded-md bg-white/5" />
                </div>
                <div className="flex shrink-0 gap-2">
                  <div className="h-6 w-16 rounded-md bg-white/5 sm:w-20" />
                  <div className="h-6 w-14 rounded-md bg-cyan-400/20 sm:w-16" />
                </div>
              </div>

              {/* Body — scrim + overlay only cover this area */}
              <div className="relative overflow-hidden rounded-lg">
                {/* Stat cards — above chart, animated numbers mirror chart wave */}
                <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <NumberFlowGroup>
                    {[
                      { label: 'Page Views', value: mockPV.value, delta: mockPV.delta },
                      { label: 'Unique Visitors', value: mockUV.value, delta: mockUV.delta },
                      { label: 'Sessions', value: mockSessions.value, delta: mockSessions.delta },
                    ].map((stat) => (
                      <div key={stat.label} className="rounded-lg border border-white/[0.05] bg-white/[0.02] p-4">
                        <p className="mb-1 text-xs text-zinc-500">{stat.label}</p>
                        <NumberFlow value={stat.value} format={{ maximumFractionDigits: 0 }} {...cardFlowTiming} className="text-xl font-semibold text-white" />
                        <p className={`mt-1 text-xs ${stat.delta < 0 ? 'text-rose-400' : stat.delta > 0 ? 'text-emerald-400' : 'text-zinc-500'}`}>{formatTrend(stat.delta)}</p>
                      </div>
                    ))}
                  </NumberFlowGroup>
                  <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] p-4">
                    <p className="mb-1 text-xs text-zinc-500">Avg Duration</p>
                    <p className="text-xl font-semibold text-white">2m 34s</p>
                    <p className="mt-1 text-xs text-emerald-400">+3%</p>
                  </div>
                </div>

                {/* Mock chart — canvas, realistic composite wave */}
                <div className="relative h-80 rounded-lg border border-white/[0.05] bg-white/[0.01] overflow-hidden">
                  <canvas ref={chartRef} className="absolute inset-0 h-full w-full" />
                  <div className="absolute bottom-3 right-3 flex gap-4 text-xs text-zinc-500">
                    <span className="flex items-center gap-1"><span className="h-2 w-4 rounded-full bg-cyan-400 inline-block" /> Page views</span>
                    <span className="flex items-center gap-1"><span className="h-2 w-4 rounded-full bg-violet-400 inline-block opacity-60" /> Visitors</span>
                  </div>
                </div>

         
                {/* Metrics overlay — absolute centered over body area */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                  <div
                    className="w-[720px] max-w-[95%] overflow-hidden rounded-2xl backdrop-blur-md bg-black/40 pointer-events-auto"
                    style={{
                      borderTop: '1px solid rgba(255,255,255,0.07)',
                      borderLeft: '1px solid rgba(255,255,255,0.04)',
                      borderRight: '1px solid rgba(255,255,255,0.04)',
                      borderBottom: '1px solid #030305',
                      boxShadow: '0 40px 120px rgba(0,0,0,0.95), 0 16px 40px rgba(0,0,0,0.75)',
                    }}
                  >
                    <div className="grid grid-cols-3">
                      {[
                        { value: stats ? pvCount : null, label: 'Page views', spinner: !stats },
                        { value: stats ? uvCount : null, label: 'Unique visitors', spinner: !stats },
                        { value: stats ? stats.appCount : null, label: 'Apps tracked', spinner: !stats },
                      ].map((s, i) => (
                        <div key={s.label} className="px-10 py-7 text-center" style={i < 2 ? { borderRight: '1px solid rgba(255,255,255,0.04)' } : {}}>
                          <p className="text-3xl font-bold text-white sm:text-4xl">
                            {s.value !== null
                              ? <NumberFlow value={s.value} format={{ maximumFractionDigits: 0 }} transformTiming={{ duration: 1200, easing: 'ease-out' }} />
                              : '—'
                            }
                          </p>
                          <p className="text-sm text-zinc-500" style={{ transform: 'translateY(-6px)' }}>{s.label}</p>
                        </div>
                      ))}
                    </div>
                    <div style={{ borderTop: '1px solid rgba(255,255,255,0.09)' }}>
                    <div className="grid grid-cols-3" >
                      {([
                        { num: 8, display: '8', suffix: 'KB', label: 'SDK size' },
                        { num: null, display: '<50', suffix: 'ms', label: 'Latency p99' },
                        { num: 99.9, display: '99.9', suffix: '%', label: 'Uptime' },
                      ] as const).map((s, i) => (
                        <div key={s.label} className="px-10 py-7 text-center" style={i < 2 ? { borderRight: '1px solid rgba(255,255,255,0.04)' } : {}}>
                          <p className="text-3xl font-bold text-white sm:text-4xl">
                            {s.num !== null
                              ? <><NumberFlow value={s.num} format={{ maximumFractionDigits: 1 }} transformTiming={{ duration: 1200, easing: 'ease-out' }} />{s.suffix}</>
                              : `${s.display}${s.suffix}`
                            }
                          </p>
                          <p className="text-sm text-zinc-500" style={{ transform: 'translateY(-6px)' }}>{s.label}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          </div>
                 {/* Scrim behind metrics card — frosted glass over page contents */}
                <div className="absolute inset-0 rounded-2xl bg-black/30 pointer-events-none" style={{ backdropFilter: 'blur(3px)' }} />

        </div>
      </div>
    </section>
  );
}
