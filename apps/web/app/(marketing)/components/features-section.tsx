'use client';

import { Globe, Users, BarChart3, MousePointerClick, TrendingUp, Shield } from 'lucide-react';

const pillars = [
  {
    icon: Globe,
    color: 'cyan',
    eyebrow: ['Web', 'Analytics'],
    title: 'Know every page, referrer, and session.',
    description:
      'Track page views, unique visitors, sessions, bounce rates, and top referrers — with full geographic and device breakdowns. No cookies required.',
    bullets: [
      'Automatic page view tracking',
      'Session stitching across tabs',
      'UTM campaign attribution',
      'Real-time activity feed',
    ],
  },
  {
    icon: Users,
    color: 'violet',
    eyebrow: ['User', 'Analytics'],
    title: "Understand who's actually using your product.",
    description:
      'Identify users, track traits and cohorts, and see every touchpoint across their lifecycle. Cross-device identity resolution included.',
    bullets: [
      'User identification & traits',
      'Anonymous → identified linking',
      'Cross-device fingerprinting',
      'User-level activity timeline',
    ],
  },
  {
    icon: BarChart3,
    color: 'emerald',
    eyebrow: ['Product', 'Analytics'],
    title: 'Measure what users do, not just where they go.',
    description:
      'Fire custom events, build funnels, analyze retention, and track any metric that matters to your product — all from the same SDK.',
    bullets: [
      'Custom event tracking',
      'Funnel & conversion analysis',
      'Feature adoption metrics',
      'Web vitals (LCP, FID, CLS)',
    ],
  },
];

const extras = [
  {
    icon: MousePointerClick,
    title: 'Auto-click tracking',
    description: 'Decorate any element with data-analytics to capture clicks without code.',
  },
  {
    icon: TrendingUp,
    title: 'Web Vitals built-in',
    description: 'LCP, FID, CLS, TTFB, and INP tracked automatically out of the box.',
  },
  {
    icon: Shield,
    title: 'Privacy-first',
    description: 'Respects Do Not Track, no third-party cookies, GDPR-ready.',
  },
];

const colorMap: Record<string, { bg: string; ring: string; icon: string; iconWord: string; borderT: string; glow: string }> = {
  cyan: {
    bg: 'bg-cyan-400/8',
    ring: 'ring-cyan-400/20',
    icon: 'text-cyan-400',
    iconWord: 'text-cyan-400',
    borderT: 'border-t-cyan-500/30',
    glow: 'shadow-[0_0_60px_-15px_rgba(34,211,238,0.25)] hover:shadow-[0_0_80px_-10px_rgba(34,211,238,0.35)]',
  },
  violet: {
    bg: 'bg-violet-400/8',
    ring: 'ring-violet-400/20',
    icon: 'text-violet-400',
    iconWord: 'text-violet-400',
    borderT: 'border-t-violet-500/30',
    glow: 'shadow-[0_0_60px_-15px_rgba(167,139,250,0.25)] hover:shadow-[0_0_80px_-10px_rgba(167,139,250,0.35)]',
  },
  emerald: {
    bg: 'bg-emerald-400/8',
    ring: 'ring-emerald-400/20',
    icon: 'text-emerald-400',
    iconWord: 'text-emerald-400',
    borderT: 'border-t-emerald-500/30',
    glow: 'shadow-[0_0_60px_-15px_rgba(52,211,153,0.25)] hover:shadow-[0_0_80px_-10px_rgba(52,211,153,0.35)]',
  },
};

export function FeaturesSection() {
  return (
    <section id="features" className="py-28 px-6">
      <div className="mx-auto max-w-6xl">
        {/* Extras row — mini section above the pillars */}
        <div className="mb-24 grid gap-4 sm:grid-cols-3">
          {extras.map((extra) => {
            const Icon = extra.icon;
            return (
              <div
                key={extra.title}
                className="relative overflow-hidden flex items-start gap-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 shadow-[0_0_40px_-12px_rgba(255,255,255,0.06)]"
              >
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.03] via-transparent to-black/10" />
                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/5 ring-1 ring-white/10">
                  <Icon className="h-4.5 w-4.5 text-zinc-400" />
                </div>
                <div className="relative">
                  <p className="text-sm font-semibold text-white">{extra.title}</p>
                  <p className="mt-1 text-sm text-zinc-500">{extra.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Section header */}
        <div className="mb-16 text-center">
          <p className="mb-3 text-sm font-medium uppercase tracking-widest text-cyan-400">
            Three pillars, one platform
          </p>
          <h2 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Analytics that covers{' '}
            <span className="gradient-text">everything</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-zinc-400">
            Stop stitching together Plausible, Mixpanel, and Amplitude. Get all three,
            seamlessly integrated, from a single SDK.
          </p>
        </div>

        {/* Three pillars */}
        <div className="grid gap-6 lg:grid-cols-3">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            const colors = colorMap[pillar.color];
            return (
              <div
                key={pillar.eyebrow[0]}
                className={`relative overflow-hidden rounded-2xl border-t bg-[#0f0f12] p-8 transition-shadow ${colors.borderT} ${colors.glow}`}
              >
                {/* Gradient overlay */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.04] via-transparent to-black/20" />
                {/* Top-right corner glow */}
                <div className={`pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full blur-2xl opacity-20 ${colors.bg.replace('/8', '/40')}`} />

                <div className="relative">
                  {/* Icon + two-line header */}
                  <div className="mb-6 flex items-center gap-3">
                    <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ring-1 ${colors.bg} ${colors.ring}`}>
                      <Icon className={`h-6 w-6 ${colors.icon}`} />
                    </div>
                    <div>
                      <p className={`text-sm font-semibold leading-tight ${colors.iconWord}`}>{pillar.eyebrow[0]}</p>
                      <p className="text-sm font-semibold leading-tight text-zinc-500">{pillar.eyebrow[1]}</p>
                    </div>
                  </div>

                  <h3 className="mb-3 text-xl font-semibold leading-snug text-white">
                    {pillar.title}
                  </h3>
                  <p className="mb-6 text-sm leading-relaxed text-zinc-400">
                    {pillar.description}
                  </p>

                  <ul className="space-y-2.5">
                    {pillar.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2.5 text-sm text-zinc-300">
                        <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${colors.icon.replace('text-', 'bg-')}`} />
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}
