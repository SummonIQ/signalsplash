import type { Metadata } from 'next';
import Link from 'next/link';
import { Code2, Key, Zap, Package, LayoutDashboard, Activity, Globe, Mail, Waypoints } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Help Center',
  description: 'Guides, SDK reference, and support for SignalSplash analytics.',
};

const sections = [
  {
    icon: Zap,
    title: 'Quickstart',
    description: 'Install the SDK and get your first event tracked in under 5 minutes.',
    href: '/help/getting-started',
    color: 'cyan',
  },
  {
    icon: Package,
    title: 'SDK reference',
    description: 'Full API reference for @summoniq/signalsplash-client-sdk — track, identify, page, and more.',
    href: '/help/sdk',
    color: 'violet',
  },
  {
    icon: Key,
    title: 'App IDs & projects',
    description: 'How to create projects, manage app IDs, and scope your data.',
    href: '/help/api-keys',
    color: 'emerald',
  },
  {
    icon: Waypoints,
    title: 'MCP server',
    description: 'Expose SignalSplash analytics to AI agents and local MCP clients.',
    href: '/help/mcp',
    color: 'cyan',
  },
  {
    icon: Code2,
    title: 'Event tracking',
    description: 'Track custom events, identify logged-in users, and send traits.',
    href: '/help/sdk#tracking-events',
    color: 'pink',
  },
  {
    icon: LayoutDashboard,
    title: 'Dashboard guide',
    description: 'Overview, Sessions, Events, Users, Web Vitals, and Search Console.',
    href: '/help/dashboard',
    color: 'amber',
  },
  {
    icon: Globe,
    title: 'Web Vitals',
    description: 'Track Core Web Vitals — LCP, CLS, INP, TTFB — across real user sessions.',
    href: '/help/dashboard#web-vitals',
    color: 'sky',
  },
  {
    icon: Activity,
    title: 'Real-time data',
    description: 'Events appear in your dashboard within seconds. No batching delays.',
    href: '/help/getting-started#real-time',
    color: 'rose',
  },
  {
    icon: Mail,
    title: 'Contact & support',
    description: 'Reach us at support@signalsplash.com. We usually respond within a day.',
    href: '/help/support',
    color: 'zinc',
  },
];

const colorMap: Record<string, { icon: string; iconRing: string; borderT: string; glow: string; cornerGlow: string }> = {
  cyan:    { icon: 'text-cyan-400 bg-cyan-400/10',      iconRing: 'ring-cyan-400/20',    borderT: 'border-t-cyan-500/15',    glow: 'hover:shadow-[0_0_30px_rgba(34,211,238,0.08)]',    cornerGlow: 'bg-cyan-400/20' },
  violet:  { icon: 'text-violet-400 bg-violet-400/10',  iconRing: 'ring-violet-400/20',  borderT: 'border-t-violet-500/15',  glow: 'hover:shadow-[0_0_30px_rgba(139,92,246,0.08)]',    cornerGlow: 'bg-violet-400/20' },
  emerald: { icon: 'text-emerald-400 bg-emerald-400/10', iconRing: 'ring-emerald-400/20', borderT: 'border-t-emerald-500/15', glow: 'hover:shadow-[0_0_30px_rgba(52,211,153,0.08)]',   cornerGlow: 'bg-emerald-400/20' },
  pink:    { icon: 'text-pink-400 bg-pink-400/10',      iconRing: 'ring-pink-400/20',    borderT: 'border-t-pink-500/15',    glow: 'hover:shadow-[0_0_30px_rgba(244,114,182,0.08)]',   cornerGlow: 'bg-pink-400/20' },
  amber:   { icon: 'text-amber-400 bg-amber-400/10',    iconRing: 'ring-amber-400/20',   borderT: 'border-t-amber-500/15',   glow: 'hover:shadow-[0_0_30px_rgba(251,191,36,0.08)]',    cornerGlow: 'bg-amber-400/20' },
  sky:     { icon: 'text-sky-400 bg-sky-400/10',        iconRing: 'ring-sky-400/20',     borderT: 'border-t-sky-500/15',     glow: 'hover:shadow-[0_0_30px_rgba(56,189,248,0.08)]',    cornerGlow: 'bg-sky-400/20' },
  rose:    { icon: 'text-rose-400 bg-rose-400/10',      iconRing: 'ring-rose-400/20',    borderT: 'border-t-rose-500/15',    glow: 'hover:shadow-[0_0_30px_rgba(251,113,133,0.08)]',   cornerGlow: 'bg-rose-400/20' },
  zinc:    { icon: 'text-zinc-400 bg-zinc-400/10',      iconRing: 'ring-zinc-400/20',    borderT: 'border-t-zinc-500/15',    glow: 'hover:shadow-[0_0_30px_rgba(161,161,170,0.08)]',   cornerGlow: 'bg-zinc-400/20' },
};

export default function DocsPage() {
  return (
    <main className="mx-auto max-w-6xl px-6 pb-32 pt-36">
        <div className="mb-16 text-center">
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            How can we help?
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-lg text-zinc-400">
            Guides, SDK reference, and support for everything SignalSplash.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sections.map((s) => {
            const c = colorMap[s.color];
            const Icon = s.icon;
            return (
              <Link
                key={s.title}
                href={s.href}
                className={`group relative overflow-hidden rounded-xl border border-t-2 ${c.borderT} border-white/[0.06] bg-white/[0.02] p-6 transition-all duration-300 hover:border-white/10 hover:bg-white/[0.03] ${c.glow}`}
              >
                {/* gradient overlay */}
                <div className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-br from-white/[0.03] to-black/20" />
                {/* corner glow */}
                <div className={`pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full ${c.cornerGlow} blur-2xl`} />

                <div className="relative flex flex-col gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ring-inset ${c.icon} ${c.iconRing}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-white">{s.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-500">{s.description}</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
    </main>
  );
}
