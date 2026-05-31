import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ProseLayout, ProseH1, ProseH2, ProseP, ProseUl, ProseLi, ProseMeta,
} from '../../components/prose-layout';

export const metadata: Metadata = {
  title: 'Quickstart',
  description: 'Get SignalSplash up and running in under 5 minutes. Install the SDK, track your first event, and see real-time data.',
};

export default function GettingStartedPage() {
  return (
    <ProseLayout backHref="/help" backLabel="Back to Help Center">
      <ProseH1>Quickstart</ProseH1>
      <ProseP>
        Get SignalSplash tracking events in your app in under 5 minutes. No cookies, no
        complex config — just install, wrap, and ship.
      </ProseP>
      <ProseMeta date="2026-04-12" />

      <ProseH2 id="prerequisites">Prerequisites</ProseH2>
      <ProseUl>
        <ProseLi>A SignalSplash account — <Link href="/signup" className="text-cyan-400 hover:underline">sign up free</Link></ProseLi>
        <ProseLi>A React or Next.js project (any bundler works)</ProseLi>
        <ProseLi>Node 18+ or Bun 1.0+</ProseLi>
      </ProseUl>

      <ProseH2 id="install">1. Install the SDK</ProseH2>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`npm install @summoniq/signalsplash-client-sdk`}
      </pre>
      <ProseP>Or with your preferred package manager:</ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`yarn add @summoniq/signalsplash-client-sdk
# or
bun add @summoniq/signalsplash-client-sdk`}
      </pre>

      <ProseH2 id="add-provider">2. Add the provider</ProseH2>
      <ProseP>
        Wrap your app with <code className="text-cyan-400">AnalyticsProvider</code> in your
        root layout. This initializes the SDK and starts tracking page views automatically.
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`// app/layout.tsx
import { AnalyticsProvider, WebVitals } from '@summoniq/signalsplash-client-sdk/react';

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AnalyticsProvider config={{
          appId: 'your-app-id',
          endpoint: 'https://api.signalsplash.com/api/events',
        }}>
          <WebVitals />
          {children}
        </AnalyticsProvider>
      </body>
    </html>
  );
}`}
      </pre>
      <ProseP>
        Replace <code className="text-cyan-400">your-app-id</code> with the app ID from
        your <Link href="/help/api-keys" className="text-cyan-400 hover:underline">project settings</Link>.
      </ProseP>

      <ProseH2 id="track-event">3. Track your first custom event</ProseH2>
      <ProseP>
        Page views are tracked automatically. To track something custom:
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`import { useAnalytics } from '@summoniq/signalsplash-client-sdk/react';

function SignUpButton() {
  const { track } = useAnalytics();

  return (
    <button onClick={() => track('signup_clicked', { plan: 'free' })}>
      Sign up
    </button>
  );
}`}
      </pre>

      <ProseH2 id="verify">4. Verify it works</ProseH2>
      <ProseP>
        Open your app in a browser and navigate to a page. Then head to
        your <Link href="/all/overview" className="text-cyan-400 hover:underline">dashboard</Link>.
        You should see your first page view within seconds.
      </ProseP>
      <ProseUl>
        <ProseLi>The <strong className="text-zinc-300">Events</strong> tab shows every event in real time</ProseLi>
        <ProseLi>The <strong className="text-zinc-300">Overview</strong> tab shows aggregate stats and charts</ProseLi>
        <ProseLi>The <strong className="text-zinc-300">Sessions</strong> tab shows individual user journeys</ProseLi>
      </ProseUl>

      <ProseH2 id="real-time">Real-time data</ProseH2>
      <ProseP>
        Events appear in your dashboard within seconds of occurring. There is no batching
        delay on the server side — when the SDK flushes an event (every 5 seconds or when
        the queue hits 10 events), it shows up immediately.
      </ProseP>
      <ProseP>
        The SDK also flushes automatically when the user navigates away or switches tabs,
        so you won't lose events to abandoned sessions.
      </ProseP>

      <ProseH2 id="config-options">Configuration options</ProseH2>
      <ProseP>
        The <code className="text-cyan-400">config</code> prop accepts these options:
      </ProseP>
      <div className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/[0.06] text-left text-zinc-400">
              <th className="px-4 py-2 font-medium">Option</th>
              <th className="px-4 py-2 font-medium">Default</th>
              <th className="px-4 py-2 font-medium">Description</th>
            </tr>
          </thead>
          <tbody className="text-zinc-400">
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">appId</code></td>
              <td className="px-4 py-2">—</td>
              <td className="px-4 py-2">Required. Your project identifier.</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">endpoint</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">/api/events</code></td>
              <td className="px-4 py-2">Event ingestion URL.</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">enabled</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">true</code></td>
              <td className="px-4 py-2">Toggle analytics on/off.</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">trackPageViews</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">true</code></td>
              <td className="px-4 py-2">Auto-track page navigations.</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">trackWebVitals</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">true</code></td>
              <td className="px-4 py-2">Track Core Web Vitals.</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">trackClicks</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">true</code></td>
              <td className="px-4 py-2">Auto-track link and button clicks.</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">respectDoNotTrack</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">true</code></td>
              <td className="px-4 py-2">Honor the browser DNT setting.</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">sessionTimeout</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">30</code></td>
              <td className="px-4 py-2">Minutes of inactivity before a new session starts.</td>
            </tr>
            <tr>
              <td className="px-4 py-2"><code className="text-cyan-400">debug</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">false</code></td>
              <td className="px-4 py-2">Log events to the console.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <ProseH2 id="next-steps">Next steps</ProseH2>
      <ProseUl>
        <ProseLi><Link href="/help/sdk" className="text-cyan-400 hover:underline">SDK reference</Link> — full API for track, identify, hooks, and components</ProseLi>
        <ProseLi><Link href="/help/dashboard" className="text-cyan-400 hover:underline">Dashboard guide</Link> — understand every tab and metric</ProseLi>
        <ProseLi><Link href="/help/api-keys" className="text-cyan-400 hover:underline">App IDs & projects</Link> — managing multiple apps</ProseLi>
      </ProseUl>
    </ProseLayout>
  );
}
