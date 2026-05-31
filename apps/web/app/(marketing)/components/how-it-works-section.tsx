'use client';

import { Package, Zap, BarChart3 } from 'lucide-react';

const steps = [
  {
    number: '01',
    icon: Package,
    title: 'Install the SDK',
    description:
      'One package. Works with Next.js, React, Vue, or any web app. Under 8KB gzipped.',
    code: 'npm install @summoniq/signalsplash-client-sdk',
    color: 'cyan',
  },
  {
    number: '02',
    icon: Zap,
    title: 'Initialize & track',
    description:
      'Configure with your App ID. Page views are tracked automatically. Add custom events where you need them.',
    code: "analytics.track('button_clicked', { label: 'CTA' })",
    color: 'violet',
  },
  {
    number: '03',
    icon: BarChart3,
    title: 'See the insights',
    description:
      'Open your SignalSplash dashboard. Real-time event feed, session replays, funnel analysis — all live instantly.',
    code: '# Dashboard ready at app.signalsplash.com',
    color: 'emerald',
  },
];

const colorMap: Record<string, { num: string; icon: string; code: string; line: string }> = {
  cyan: { num: 'text-cyan-400', icon: 'text-cyan-400', code: 'text-cyan-300', line: 'bg-cyan-400' },
  violet: { num: 'text-violet-400', icon: 'text-violet-400', code: 'text-violet-300', line: 'bg-violet-400' },
  emerald: { num: 'text-emerald-400', icon: 'text-emerald-400', code: 'text-emerald-300', line: 'bg-emerald-400' },
};

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-28 px-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-16 text-center">
          <p className="mb-3 text-sm font-medium uppercase tracking-widest text-cyan-400">
            Up in minutes
          </p>
          <h2 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Three steps to full coverage
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-zinc-400">
            No complex configuration. No infrastructure to manage.
            Install, track, ship.
          </p>
        </div>

        <div className="relative grid gap-8 lg:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.icon;
            const colors = colorMap[step.color];
            return (
              <div key={step.number} className="relative flex flex-col">
                {/* Step number + icon */}
                <div className="mb-5 flex items-center gap-4">
                  <span className={`text-5xl font-bold tabular-nums ${colors.num} opacity-30`}>
                    {step.number}
                  </span>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
                    <Icon className={`h-5 w-5 ${colors.icon}`} />
                  </div>
                </div>

                <h3 className="mb-3 text-xl font-semibold text-white">{step.title}</h3>
                <p className="mb-5 text-sm leading-relaxed text-zinc-400">{step.description}</p>

                {/* Mini code block */}
                <div className="mt-auto flex items-center gap-1 overflow-x-auto rounded-lg border border-white/[0.06] bg-[#0a0a0d] px-4 py-3 font-mono text-xs">
                  <span className="shrink-0 text-zinc-500">$</span>
                  <span className={`whitespace-nowrap ${colors.code}`}>{step.code}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
