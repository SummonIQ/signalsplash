import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ProseLayout, ProseH1, ProseH2, ProseP, ProseUl, ProseLi, ProseMeta,
} from '../../components/prose-layout';

export const metadata: Metadata = {
  title: 'App IDs & API Access',
  description: 'How SignalSplash app IDs work and how Pro customers can use API keys and the server SDK to read their data.',
};

export default function ApiKeysPage() {
  return (
    <ProseLayout backHref="/help" backLabel="Back to Help Center">
      <ProseH1>App IDs & API Access</ProseH1>
      <ProseP>
        Every application you track with SignalSplash is identified by a unique app ID.
        This is how events are scoped, filtered, and displayed in the dashboard.
      </ProseP>
      <ProseMeta date="2026-04-12" />

      <ProseH2 id="what-is-an-app-id">What is an app ID?</ProseH2>
      <ProseP>
        An app ID is a short, human-readable string you choose when creating a project —
        for example <code className="text-cyan-400">my-saas-app</code> or{' '}
        <code className="text-cyan-400">marketing-site</code>. It's passed as the{' '}
        <code className="text-cyan-400">appId</code> config option when initializing the SDK.
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`<AnalyticsProvider config={{
  appId: 'my-saas-app',          // <-- this is the app ID
  endpoint: 'https://api.signalsplash.com/api/events',
}}>
  {children}
</AnalyticsProvider>`}
      </pre>
      <ProseP>
        Every event sent by the SDK includes this app ID, so your data is automatically
        separated per project.
      </ProseP>

      <ProseH2 id="creating-a-project">Creating a project</ProseH2>
      <ProseP>
        When you <Link href="/signup" className="text-cyan-400 hover:underline">sign up</Link>,
        your first project is created automatically. To add more projects, use the project
        dropdown at the top of the dashboard and select "New project".
      </ProseP>
      <ProseP>
        Choose an app ID that's short and descriptive. It cannot be changed after creation,
        since it's embedded in your SDK config and stored with every event.
      </ProseP>

      <ProseH2 id="multiple-projects">Running multiple projects</ProseH2>
      <ProseP>
        You can track as many apps as you want. Each gets its own isolated data, but you
        can view an aggregate "All Projects" view in the dashboard to compare them
        side by side.
      </ProseP>
      <ProseUl>
        <ProseLi>Each app has its own events, sessions, and users</ProseLi>
        <ProseLi>The project dropdown in the dashboard header switches between them</ProseLi>
        <ProseLi>Web Vitals and all dashboard data are scoped per app ID</ProseLi>
      </ProseUl>

      <ProseH2 id="ingestion-endpoint">Ingestion endpoint</ProseH2>
      <ProseP>
        All events are sent to:
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`https://api.signalsplash.com/api/events`}
      </pre>
      <ProseP>
        No authentication is required for event ingestion — the app ID scopes the data.
        This keeps the SDK lightweight and avoids exposing secrets in client-side code.
      </ProseP>

      <ProseH2 id="security">Security considerations</ProseH2>
      <ProseP>
        Because the app ID is embedded in your client-side code, it's visible to anyone
        who inspects your page source. This is by design — the app ID is an identifier,
        not a secret.
      </ProseP>
      <ProseUl>
        <ProseLi>App IDs are write-only scoped — they can send events but cannot read your data</ProseLi>
        <ProseLi>Dashboard access requires authentication with your SignalSplash account</ProseLi>
        <ProseLi>No PII is collected by default — user identification is opt-in via <code className="text-cyan-400">identify()</code></ProseLi>
      </ProseUl>

      <ProseH2 id="pro-api-access">Pro API access</ProseH2>
      <ProseP>
        Read access to SignalSplash data is a <strong className="text-zinc-300">Pro</strong> feature.
        Pro accounts can create API keys from the dashboard settings page and use either the
        direct REST API or the server SDK from backend code.
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`npm install @summoniq/signalsplash-server-sdk`}
      </pre>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`import { SignalSplashServerSdk } from '@summoniq/signalsplash-server-sdk';

const sdk = new SignalSplashServerSdk({
  apiKey: process.env.SIGNALSPLASH_API_KEY!,
});

const summary = await sdk.summary({ appId: 'my-saas-app' });`}
      </pre>
      <ProseP>
        Use <code className="text-cyan-400">overview()</code> when you need the same
        datasets used by the dashboard overview: summary metrics, trend chart data,
        activity heatmap, event funnel, traffic sources, web vitals, and recent sessions.
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`const overview = await sdk.overview({
  appId: 'my-saas-app',
  from: Date.now() - 7 * 86400000,
  to: Date.now(),
  timezone: 'America/Los_Angeles',
});`}
      </pre>
      <ProseP>
        Direct API calls use a bearer token and the same account-managed API keys:
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`curl https://signalsplash.com/api/public/v1/summary?appId=my-saas-app \\
  -H "Authorization: Bearer $SIGNALSPLASH_API_KEY"`}
      </pre>
      <ProseP>
        Public read endpoints are available for{' '}
        <code className="text-cyan-400">summary</code>,{' '}
        <code className="text-cyan-400">daily</code>,{' '}
        <code className="text-cyan-400">events</code>,{' '}
        <code className="text-cyan-400">users</code>,{' '}
        <code className="text-cyan-400">sessions</code>,{' '}
        <code className="text-cyan-400">overview</code>,{' '}
        <code className="text-cyan-400">activity-heatmap</code>,{' '}
        <code className="text-cyan-400">funnel</code>,{' '}
        <code className="text-cyan-400">traffic-sources</code>,{' '}
        <code className="text-cyan-400">web-vitals</code>, and{' '}
        <code className="text-cyan-400">clickstream</code>.
      </ProseP>

      <ProseH2 id="next-steps">Next steps</ProseH2>
      <ProseUl>
        <ProseLi><Link href="/help/getting-started" className="text-cyan-400 hover:underline">Quickstart</Link> — install the SDK and send your first event</ProseLi>
        <ProseLi><Link href="/help/sdk" className="text-cyan-400 hover:underline">SDK reference</Link> — full API docs</ProseLi>
        <ProseLi><Link href="/help/dashboard" className="text-cyan-400 hover:underline">Dashboard guide</Link> — understanding your data</ProseLi>
      </ProseUl>
    </ProseLayout>
  );
}
