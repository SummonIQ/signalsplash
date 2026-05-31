import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ProseLayout, ProseH1, ProseH2, ProseP, ProseUl, ProseLi, ProseMeta,
} from '../../components/prose-layout';

export const metadata: Metadata = {
  title: 'Dashboard Guide',
  description: 'Understand every tab in the SignalSplash dashboard — Overview, Sessions, Events, Users, Web Vitals, and Search Console.',
};

export default function DashboardPage() {
  return (
    <ProseLayout backHref="/help" backLabel="Back to Help Center">
      <ProseH1>Dashboard Guide</ProseH1>
      <ProseP>
        A walkthrough of every tab in the SignalSplash dashboard and what the metrics mean.
      </ProseP>
      <ProseMeta date="2026-04-12" />

      <ProseH2 id="global-controls">Global controls</ProseH2>
      <ProseP>
        Two controls at the top of the dashboard affect every tab:
      </ProseP>
      <ProseUl>
        <ProseLi>
          <strong className="text-zinc-300">Project dropdown</strong> — switch between your apps
          or select "All Projects" for an aggregate view. Your selection persists as you
          navigate between tabs.
        </ProseLi>
        <ProseLi>
          <strong className="text-zinc-300">Timeframe selector</strong> — filter all data to
          Today, 7 days, 30 days, or All time. Also persists across tabs.
        </ProseLi>
      </ProseUl>

      <ProseH2 id="overview">Overview</ProseH2>
      <ProseP>
        The landing tab. Shows high-level metrics and breakdowns for the selected project
        and timeframe.
      </ProseP>
      <ProseUl>
        <ProseLi><strong className="text-zinc-300">Stats row</strong> — total page views, unique visitors, sessions, avg session duration, bounce rate</ProseLi>
        <ProseLi><strong className="text-zinc-300">Daily chart</strong> — page views and visitors over time</ProseLi>
        <ProseLi><strong className="text-zinc-300">Top pages</strong> — most-visited paths ranked by views</ProseLi>
        <ProseLi><strong className="text-zinc-300">Referrers</strong> — where your traffic is coming from</ProseLi>
        <ProseLi><strong className="text-zinc-300">Countries</strong> — visitor geography</ProseLi>
        <ProseLi><strong className="text-zinc-300">Devices</strong> — desktop vs mobile vs tablet breakdown</ProseLi>
        <ProseLi><strong className="text-zinc-300">Browsers &amp; OS</strong> — Chrome, Safari, Firefox, etc.</ProseLi>
      </ProseUl>

      <ProseH2 id="sessions">Sessions</ProseH2>
      <ProseP>
        A chronological list of individual sessions. Each row shows:
      </ProseP>
      <ProseUl>
        <ProseLi>Browser and OS</ProseLi>
        <ProseLi>Device type (desktop / mobile / tablet)</ProseLi>
        <ProseLi>Session duration</ProseLi>
        <ProseLi>Page view count</ProseLi>
        <ProseLi>Entry page and referrer</ProseLi>
        <ProseLi>Country and city (when available)</ProseLi>
      </ProseUl>
      <ProseP>
        A session starts when a user first loads a page and ends after 30 minutes of
        inactivity (configurable via{' '}
        <code className="text-cyan-400">sessionTimeout</code> in the SDK config).
      </ProseP>

      <ProseH2 id="events">Events</ProseH2>
      <ProseP>
        A real-time stream of every event — page views, custom events, identifies, clicks,
        and web vitals. Each event shows:
      </ProseP>
      <ProseUl>
        <ProseLi>Event type and name</ProseLi>
        <ProseLi>Path where it occurred</ProseLi>
        <ProseLi>Custom properties (expandable)</ProseLi>
        <ProseLi>Timestamp</ProseLi>
      </ProseUl>
      <ProseP>
        Use the type filter to narrow down to specific event types (e.g. only custom
        track events, only page views).
      </ProseP>

      <ProseH2 id="users">Users</ProseH2>
      <ProseP>
        Shows users that have been identified via the{' '}
        <code className="text-cyan-400">identify()</code> call. Each user row displays:
      </ProseP>
      <ProseUl>
        <ProseLi>Name and email (from traits)</ProseLi>
        <ProseLi>First seen and last seen dates</ProseLi>
        <ProseLi>Total sessions and events</ProseLi>
        <ProseLi>Custom traits you passed to identify</ProseLi>
      </ProseUl>
      <ProseP>
        Click a user to see their full activity history — every session and event
        associated with that identity.
      </ProseP>

      <ProseH2 id="web-vitals">Web Vitals</ProseH2>
      <ProseP>
        Tracks Core Web Vitals from real user sessions (RUM). Requires the{' '}
        <code className="text-cyan-400">{'<WebVitals />'}</code> component in your layout. Metrics
        displayed:
      </ProseP>
      <div className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/[0.06] text-left text-zinc-400">
              <th className="px-4 py-2 font-medium">Metric</th>
              <th className="px-4 py-2 font-medium">What it measures</th>
              <th className="px-4 py-2 font-medium">Good threshold</th>
            </tr>
          </thead>
          <tbody className="text-zinc-400">
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><strong className="text-zinc-300">LCP</strong></td>
              <td className="px-4 py-2">Largest Contentful Paint — loading performance</td>
              <td className="px-4 py-2">&le; 2.5s</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><strong className="text-zinc-300">CLS</strong></td>
              <td className="px-4 py-2">Cumulative Layout Shift — visual stability</td>
              <td className="px-4 py-2">&le; 0.1</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><strong className="text-zinc-300">INP</strong></td>
              <td className="px-4 py-2">Interaction to Next Paint — responsiveness</td>
              <td className="px-4 py-2">&le; 200ms</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><strong className="text-zinc-300">TTFB</strong></td>
              <td className="px-4 py-2">Time to First Byte — server response time</td>
              <td className="px-4 py-2">&le; 800ms</td>
            </tr>
            <tr>
              <td className="px-4 py-2"><strong className="text-zinc-300">FCP</strong></td>
              <td className="px-4 py-2">First Contentful Paint — first render</td>
              <td className="px-4 py-2">&le; 1.8s</td>
            </tr>
          </tbody>
        </table>
      </div>
      <ProseP>
        Values are shown as p75 (75th percentile) across all sessions. Each metric is
        rated as <span className="text-emerald-400">good</span>,{' '}
        <span className="text-amber-400">needs improvement</span>, or{' '}
        <span className="text-rose-400">poor</span> based on the thresholds above.
      </ProseP>
      <ProseP>
        You can break down Web Vitals by page to find which routes are underperforming.
      </ProseP>

      <ProseH2 id="search-console">Search Console</ProseH2>
      <ProseP>
        If you connect your Google account, this tab pulls in Google Search Console data
        for your domain:
      </ProseP>
      <ProseUl>
        <ProseLi><strong className="text-zinc-300">Queries</strong> — what people searched to find your site</ProseLi>
        <ProseLi><strong className="text-zinc-300">Impressions</strong> — how often your pages appeared in results</ProseLi>
        <ProseLi><strong className="text-zinc-300">CTR</strong> — click-through rate from search results</ProseLi>
        <ProseLi><strong className="text-zinc-300">Position</strong> — average ranking in search results</ProseLi>
      </ProseUl>

      <ProseH2 id="next-steps">Next steps</ProseH2>
      <ProseUl>
        <ProseLi><Link href="/help/getting-started" className="text-cyan-400 hover:underline">Quickstart</Link> — set up tracking in 5 minutes</ProseLi>
        <ProseLi><Link href="/help/sdk" className="text-cyan-400 hover:underline">SDK reference</Link> — hooks, components, and the full API</ProseLi>
        <ProseLi><Link href="/help/support" className="text-cyan-400 hover:underline">Support</Link> — reach out if something looks off</ProseLi>
      </ProseUl>
    </ProseLayout>
  );
}
