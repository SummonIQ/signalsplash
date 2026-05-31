import type { Metadata } from 'next';
import { Check, Globe, LineChart, Users, Zap } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Features',
  description: 'Web, user, and product analytics — all in one platform. See everything SignalSplash can do.',
};

const featureGroups = [
  {
    category: 'Web Analytics',
    color: 'cyan',
    icon: Globe,
    features: [
      { title: 'Page view tracking', description: 'Automatic tracking of every page view with URL, referrer, and browser metadata.' },
      { title: 'Unique visitor counting', description: 'Privacy-preserving unique visitor identification without cookies.' },
      { title: 'Bounce & session duration', description: 'Understand engagement depth beyond raw page view counts.' },
      { title: 'Traffic sources & referrers', description: 'See exactly where your traffic is coming from — organic, social, direct, or campaigns.' },
      { title: 'Top pages & exit pages', description: 'Know which pages attract the most attention and where users drop off.' },
      { title: 'Device, browser, & OS breakdown', description: 'Full breakdown of the devices and platforms your visitors use.' },
      { title: 'Geographic data', description: 'Country-level audience insights to understand your global reach.' },
      { title: 'Web Vitals monitoring', description: 'LCP, FID, CLS, TTFB — track Core Web Vitals across real user sessions.' },
    ],
  },
  {
    category: 'User Analytics',
    color: 'violet',
    icon: Users,
    features: [
      { title: 'Identified user tracking', description: 'Attach analytics events to real user accounts once they sign in.' },
      { title: 'User profiles', description: 'Build rich profiles from traits you send — name, email, plan, and custom attributes.' },
      { title: 'Session history', description: 'Replay the full sequence of pages and events for any user session.' },
      { title: 'First & last seen', description: 'Track when users first appeared and their most recent activity.' },
      { title: 'User-level filtering', description: 'Filter any report by specific users or cohorts.' },
    ],
  },
  {
    category: 'Product Analytics',
    color: 'pink',
    icon: LineChart,
    features: [
      { title: 'Custom event tracking', description: 'Track any interaction — button clicks, form submissions, feature usage — with a single SDK call.' },
      { title: 'Event properties', description: 'Attach arbitrary metadata to events for rich segmentation and filtering.' },
      { title: 'Funnels', description: 'Define multi-step conversion funnels and see exactly where users drop off. Coming soon.' },
      { title: 'Retention analysis', description: 'Measure how well your product keeps users coming back day over day. Coming soon.' },
      { title: 'Feature adoption', description: 'Track which features are being used and by whom. Coming soon.' },
    ],
  },
  {
    category: 'Platform',
    color: 'emerald',
    icon: Zap,
    features: [
      { title: 'Multi-app support', description: 'Manage analytics for multiple products from a single dashboard.' },
      { title: 'Lightweight SDK', description: 'Under 3KB gzipped. No performance impact on your app.' },
      { title: 'Real-time data', description: 'Events appear in your dashboard within seconds of occurring.' },
      { title: 'API access', description: 'Query your data programmatically via our REST API.' },
      { title: 'Data export', description: 'Export raw event data for use in your own pipelines. Coming soon.' },
      { title: 'Privacy first', description: 'No third-party cookies, no fingerprinting. GDPR and CCPA friendly.' },
    ],
  },
];

const colorMap: Record<string, { icon: string; heading: string; check: string; badge: string; glow: string; cornerGlow: string }> = {
  cyan: {
    icon: 'text-cyan-400 bg-cyan-400/10',
    heading: 'text-cyan-400',
    check: 'text-cyan-400',
    badge: 'bg-cyan-400/10 text-cyan-300 ring-cyan-400/20',
    glow: 'hover:shadow-[0_0_30px_rgba(34,211,238,0.07)]',
    cornerGlow: 'bg-cyan-400/20',
  },
  violet: {
    icon: 'text-violet-400 bg-violet-400/10',
    heading: 'text-violet-400',
    check: 'text-violet-400',
    badge: 'bg-violet-400/10 text-violet-300 ring-violet-400/20',
    glow: 'hover:shadow-[0_0_30px_rgba(139,92,246,0.07)]',
    cornerGlow: 'bg-violet-400/20',
  },
  pink: {
    icon: 'text-pink-400 bg-pink-400/10',
    heading: 'text-pink-400',
    check: 'text-pink-400',
    badge: 'bg-pink-400/10 text-pink-300 ring-pink-400/20',
    glow: 'hover:shadow-[0_0_30px_rgba(244,114,182,0.07)]',
    cornerGlow: 'bg-pink-400/20',
  },
  emerald: {
    icon: 'text-emerald-400 bg-emerald-400/10',
    heading: 'text-emerald-400',
    check: 'text-emerald-400',
    badge: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20',
    glow: 'hover:shadow-[0_0_30px_rgba(52,211,153,0.07)]',
    cornerGlow: 'bg-emerald-400/20',
  },
};

export default function FeaturesPage() {
  return (
    <main className="mx-auto max-w-6xl px-6 pb-32 pt-36">
        {/* Header */}
        <div className="mb-20 text-center">
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Everything you need to understand your product
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-lg text-zinc-400">
            One SDK. Three analytics pillars. Full visibility into how your app is performing, who's using it, and what they're doing.
          </p>
        </div>

        {/* Feature groups */}
        <div className="space-y-24">
          {featureGroups.map((group) => {
            const c = colorMap[group.color];
            const Icon = group.icon;
            return (
              <div key={group.category}>
                <div className="mb-8 flex items-center gap-3">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-xl ring-1 ring-inset ring-white/10 ${c.icon}`}>
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <h2 className={`text-xl font-semibold ${c.heading}`}>{group.category}</h2>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {group.features.map((f) => (
                    <div
                      key={f.title}
                      className={`relative overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 transition-all duration-300 ${c.glow}`}
                    >
                      <div className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-br from-white/[0.03] to-black/20" />
                      <div className={`pointer-events-none absolute -right-4 -top-4 h-16 w-16 rounded-full ${c.cornerGlow} blur-xl`} />
                      <div className="relative flex items-start gap-3">
                        <Check className={`mt-0.5 h-4 w-4 shrink-0 ${c.check}`} />
                        <div>
                          <p className="text-sm font-medium text-white">{f.title}</p>
                          <p className="mt-1 text-sm leading-relaxed text-zinc-500">{f.description}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
    </main>
  );
}
