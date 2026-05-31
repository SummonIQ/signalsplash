import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ProseLayout, ProseH1, ProseH2, ProseP, ProseUl, ProseLi,
} from '../components/prose-layout';
import { BookOpen, Code2, Key, MessageCircle, Waypoints, Zap } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Help',
  description: 'Guides and answers for getting the most out of SignalSplash.',
};

const sections = [
  {
    icon: Zap,
    title: 'Getting started',
    id: 'getting-started',
  },
  {
    icon: Code2,
    title: 'Installing the SDK',
    id: 'sdk',
  },
  {
    icon: Key,
    title: 'API keys and projects',
    id: 'api-keys',
  },
  {
    icon: Waypoints,
    title: 'MCP server',
    id: 'mcp',
  },
  {
    icon: BookOpen,
    title: 'Understanding your dashboard',
    id: 'dashboard',
  },
  {
    icon: MessageCircle,
    title: 'Contact & support',
    id: 'support',
  },
];

export default function HelpPage() {
  return (
    <ProseLayout>
      <ProseH1>Help & Documentation</ProseH1>
      <ProseP>Everything you need to get SignalSplash working in your project.</ProseP>

      <nav className="mb-10 flex flex-wrap gap-2">
        {sections.map((s) => {
          const Icon = s.icon;
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-xs text-zinc-400 transition-colors hover:border-cyan-400/20 hover:text-cyan-400"
            >
              <Icon className="h-3.5 w-3.5" />
              {s.title}
            </a>
          );
        })}
      </nav>

      <ProseH2 id="getting-started">Getting started</ProseH2>
      <ProseP>
        SignalSplash gives you web analytics, user analytics, product events, and Core
        Web Vitals in a single SDK — no cookies required. Here's how to get up and
        running in under 5 minutes.
      </ProseP>
      <ProseUl>
        <ProseLi>Sign up at <Link href="/signup" className="text-cyan-400 hover:underline">signalsplash.com/signup</Link></ProseLi>
        <ProseLi>Your first project (<code className="text-cyan-400">app ID</code>) is created automatically</ProseLi>
        <ProseLi>Install the SDK in your project (see below)</ProseLi>
        <ProseLi>Visit <Link href="/all/overview" className="text-cyan-400 hover:underline">your dashboard</Link> — data starts appearing within seconds of your first page view</ProseLi>
      </ProseUl>

      <ProseH2 id="sdk">Installing the SDK</ProseH2>
      <ProseP>Install via npm, yarn, or bun:</ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`npm install @summoniq/signalsplash-client-sdk`}
      </pre>

      <ProseP>For Next.js, wrap your app with the provider in your root layout:</ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`// app/layout.tsx
import { AnalyticsProvider } from '@summoniq/signalsplash-client-sdk/react';

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <AnalyticsProvider
          appId="your-app-id"
          endpoint="https://api.signalsplash.com/api/events"
        >
          {children}
        </AnalyticsProvider>
      </body>
    </html>
  );
}`}
      </pre>

      <ProseP>
        Page views are tracked automatically. To track custom events:
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`import { useAnalytics } from '@summoniq/signalsplash-client-sdk/react';

const { track } = useAnalytics();
track('button_clicked', { label: 'Sign up' });`}
      </pre>

      <ProseP>To identify a logged-in user:</ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`identify(user.id, {
  email: user.email,
  name: user.name,
  plan: 'pro',
});`}
      </pre>

      <ProseH2 id="api-keys">API keys and app IDs</ProseH2>
      <ProseP>
        Each application you track has a unique <strong className="text-zinc-300">app ID</strong>. This is passed as the <code className="text-cyan-400">appId</code> prop on the provider and is the key used in all API calls and dashboard filtering.
      </ProseP>
      <ProseP>
        Current app IDs tracked in SignalSplash:
      </ProseP>
      <ProseUl>
        <ProseLi><code className="text-cyan-400">signalsplash</code> — this app</ProseLi>
        <ProseLi><code className="text-cyan-400">grabbatime</code> — grabbatime.com</ProseLi>
        <ProseLi><code className="text-cyan-400">budgetbloom</code> — budgetbloom.app</ProseLi>
        <ProseLi><code className="text-cyan-400">gimme-job</code> — gimmejob.com</ProseLi>
        <ProseLi><code className="text-cyan-400">summoniq</code> — summoniq.com</ProseLi>
      </ProseUl>
      <ProseP>
        Events are sent to <code className="text-cyan-400">https://api.signalsplash.com/api/events</code>.
        No authentication is required for event ingestion — the <code className="text-cyan-400">appId</code> scopes the data.
      </ProseP>

      <ProseH2 id="mcp">MCP server</ProseH2>
      <ProseP>
        Pro API keys can also be used with the SignalSplash MCP server so AI agents can
        inspect summary, event, session, user, source, funnel, heatmap, and web vitals
        data from your analytics account.
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`URL: https://signalsplash.com/api/mcp
Authorization: Bearer ss_live_...`}
      </pre>
      <ProseP>
        See the <Link href="/help/mcp" className="text-cyan-400 hover:underline">MCP setup guide</Link> for available tools and configuration details.
      </ProseP>

      <ProseH2 id="dashboard">Understanding your dashboard</ProseH2>
      <ProseUl>
        <ProseLi><strong className="text-zinc-300">Overview</strong> — aggregate stats, daily chart, top pages, referrers, countries, device breakdown</ProseLi>
        <ProseLi><strong className="text-zinc-300">Sessions</strong> — individual session list with device, browser, duration, and page count</ProseLi>
        <ProseLi><strong className="text-zinc-300">Events</strong> — raw event stream with type, path, and properties</ProseLi>
        <ProseLi><strong className="text-zinc-300">Users</strong> — identified users with traits and activity history</ProseLi>
        <ProseLi><strong className="text-zinc-300">Web Vitals</strong> — p75 LCP, CLS, INP, TTFB, FCP per app and page</ProseLi>
        <ProseLi><strong className="text-zinc-300">Search</strong> — Google Search Console queries, impressions, CTR, and position (requires connecting your Google account)</ProseLi>
      </ProseUl>
      <ProseP>
        Use the <strong className="text-zinc-300">project dropdown</strong> at the top of the dashboard to switch between apps or view an aggregate "All Projects" view. The <strong className="text-zinc-300">timeframe selector</strong> filters all data to Today, 7 days, 30 days, or all time. Both selections persist as you navigate between pages.
      </ProseP>

      <ProseH2 id="support">Contact & support</ProseH2>
      <ProseP>
        For bugs or feature requests:{' '}
        <a href="mailto:support@signalsplash.com" className="text-cyan-400 hover:underline">
          support@signalsplash.com
        </a>
      </ProseP>
      <ProseP>
        For privacy or data requests:{' '}
        <a href="mailto:privacy@signalsplash.com" className="text-cyan-400 hover:underline">
          privacy@signalsplash.com
        </a>
      </ProseP>
    </ProseLayout>
  );
}
