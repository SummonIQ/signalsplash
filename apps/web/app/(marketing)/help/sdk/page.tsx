import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ProseLayout, ProseH1, ProseH2, ProseP, ProseUl, ProseLi, ProseMeta,
} from '../../components/prose-layout';

export const metadata: Metadata = {
  title: 'SDK Reference',
  description: 'Full API reference for @summoniq/signalsplash-client-sdk — track, identify, hooks, components, and Web Vitals.',
};

export default function SdkPage() {
  return (
    <ProseLayout backHref="/help" backLabel="Back to Help Center">
      <ProseH1>SDK Reference</ProseH1>
      <ProseP>
        Complete API reference for the <code className="text-cyan-400">@summoniq/signalsplash-client-sdk</code> package.
        Covers hooks, components, and the standalone client.
      </ProseP>
      <ProseMeta date="2026-04-12" />

      {/* ── Hooks ── */}
      <ProseH2 id="use-analytics">useAnalytics()</ProseH2>
      <ProseP>
        The primary hook. Returns the core tracking functions.
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`import { useAnalytics } from '@summoniq/signalsplash-client-sdk/react';

const { track, pageView, identify, reset, client } = useAnalytics();`}
      </pre>
      <div className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/[0.06] text-left text-zinc-400">
              <th className="px-4 py-2 font-medium">Return value</th>
              <th className="px-4 py-2 font-medium">Type</th>
              <th className="px-4 py-2 font-medium">Description</th>
            </tr>
          </thead>
          <tbody className="text-zinc-400">
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">track</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">(name, properties?) =&gt; void</code></td>
              <td className="px-4 py-2">Track a custom event.</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">pageView</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">(properties?) =&gt; void</code></td>
              <td className="px-4 py-2">Manually track a page view.</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">identify</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">(userId, traits?) =&gt; void</code></td>
              <td className="px-4 py-2">Associate events with a known user.</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">reset</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">() =&gt; void</code></td>
              <td className="px-4 py-2">Clear user identity (e.g. on logout).</td>
            </tr>
            <tr>
              <td className="px-4 py-2"><code className="text-cyan-400">client</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">AnalyticsClient | null</code></td>
              <td className="px-4 py-2">The underlying client instance.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <ProseH2 id="use-track-event">useTrackEvent()</ProseH2>
      <ProseP>
        Returns the <code className="text-cyan-400">track</code> function directly. Useful when you
        only need to fire events and don't need identify/reset.
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`const track = useTrackEvent();
track('cta_clicked', { variant: 'hero' });`}
      </pre>

      <ProseH2 id="use-track-on-mount">useTrackOnMount(eventName, properties?)</ProseH2>
      <ProseP>
        Fires an event once when the component mounts. Safe under React strict mode —
        won't double-fire.
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`import { useTrackOnMount } from '@summoniq/signalsplash-client-sdk/react';

function PricingPage() {
  useTrackOnMount('pricing_viewed', { source: 'nav' });
  return <div>...</div>;
}`}
      </pre>

      <ProseH2 id="use-track-on-unmount">useTrackOnUnmount(eventName, properties?)</ProseH2>
      <ProseP>
        Fires an event when the component unmounts.
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`import { useTrackOnUnmount } from '@summoniq/signalsplash-client-sdk/react';

function VideoPlayer() {
  useTrackOnUnmount('video_abandoned');
  return <video>...</video>;
}`}
      </pre>

      {/* ── Components ── */}
      <ProseH2 id="track-click">{'<TrackClick>'}</ProseH2>
      <ProseP>
        Wraps a child element to track clicks without writing an onClick handler.
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`import { TrackClick } from '@summoniq/signalsplash-client-sdk/react';

<TrackClick eventName="download_clicked" properties={{ file: 'report.pdf' }}>
  <button>Download report</button>
</TrackClick>`}
      </pre>
      <ProseP>
        The child's existing <code className="text-cyan-400">onClick</code> handler is preserved.
      </ProseP>

      <ProseH2 id="track-visibility">{'<TrackVisibility>'}</ProseH2>
      <ProseP>
        Uses IntersectionObserver to fire an event when an element scrolls into view.
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`import { TrackVisibility } from '@summoniq/signalsplash-client-sdk/react';

<TrackVisibility
  eventName="testimonials_seen"
  threshold={0.5}
  triggerOnce={true}
>
  <section>...</section>
</TrackVisibility>`}
      </pre>
      <div className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/[0.06] text-left text-zinc-400">
              <th className="px-4 py-2 font-medium">Prop</th>
              <th className="px-4 py-2 font-medium">Default</th>
              <th className="px-4 py-2 font-medium">Description</th>
            </tr>
          </thead>
          <tbody className="text-zinc-400">
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">eventName</code></td>
              <td className="px-4 py-2">—</td>
              <td className="px-4 py-2">Required. Event name to fire.</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">properties</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">{'{}'}</code></td>
              <td className="px-4 py-2">Custom event properties.</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">threshold</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">0.5</code></td>
              <td className="px-4 py-2">Visibility ratio (0–1) to trigger.</td>
            </tr>
            <tr>
              <td className="px-4 py-2"><code className="text-cyan-400">triggerOnce</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">true</code></td>
              <td className="px-4 py-2">Only fire once per mount.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <ProseH2 id="web-vitals">{'<WebVitals />'}</ProseH2>
      <ProseP>
        Drop this into your root layout alongside the provider to track Core Web Vitals
        (LCP, CLS, INP, TTFB, FCP). Each metric is sent as a{' '}
        <code className="text-cyan-400">web_vital</code> event with a{' '}
        <code className="text-cyan-400">rating</code> of "good", "needs-improvement", or "poor".
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`<AnalyticsProvider config={config}>
  <WebVitals />
  {children}
</AnalyticsProvider>`}
      </pre>

      {/* ── Event tracking ── */}
      <ProseH2 id="tracking-events">Tracking events</ProseH2>
      <ProseP>
        The <code className="text-cyan-400">track</code> function accepts an event name and
        an optional properties object.
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`track('checkout_started', {
  cart_value: 49.99,
  item_count: 3,
  currency: 'USD',
});`}
      </pre>
      <ProseP>
        Property values can be strings, numbers, booleans, or null.
      </ProseP>

      <ProseH2 id="identifying-users">Identifying users</ProseH2>
      <ProseP>
        Call <code className="text-cyan-400">identify</code> after login to tie anonymous activity
        to a known user. Traits are optional but recommended.
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`identify(user.id, {
  email: user.email,
  name: user.name,
  plan: 'pro',
  company: 'Acme Inc',
});`}
      </pre>
      <ProseP>Supported trait fields:</ProseP>
      <ProseUl>
        <ProseLi><code className="text-cyan-400">email</code>, <code className="text-cyan-400">name</code>, <code className="text-cyan-400">firstName</code>, <code className="text-cyan-400">lastName</code></ProseLi>
        <ProseLi><code className="text-cyan-400">avatar</code>, <code className="text-cyan-400">company</code>, <code className="text-cyan-400">createdAt</code></ProseLi>
        <ProseLi>Any custom key-value pairs</ProseLi>
      </ProseUl>
      <ProseP>
        Call <code className="text-cyan-400">reset()</code> on logout to clear the stored identity
        and start a fresh anonymous session.
      </ProseP>

      <ProseH2 id="event-context">Auto-collected context</ProseH2>
      <ProseP>
        Every event automatically includes context the SDK collects from the browser:
      </ProseP>
      <ProseUl>
        <ProseLi><strong className="text-zinc-300">Page</strong> — URL, path, title, referrer, search params, hash</ProseLi>
        <ProseLi><strong className="text-zinc-300">Device</strong> — screen size, viewport, device type, language, timezone, OS, connection type</ProseLi>
        <ProseLi><strong className="text-zinc-300">Campaign</strong> — UTM parameters parsed from the URL automatically</ProseLi>
        <ProseLi><strong className="text-zinc-300">Session</strong> — session ID, start time, page view count, entry page, entry referrer</ProseLi>
      </ProseUl>

      <ProseH2 id="event-types">Event types</ProseH2>
      <ProseP>
        Each event has a <code className="text-cyan-400">type</code> field set automatically:
      </ProseP>
      <div className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/[0.06] text-left text-zinc-400">
              <th className="px-4 py-2 font-medium">Type</th>
              <th className="px-4 py-2 font-medium">Triggered by</th>
            </tr>
          </thead>
          <tbody className="text-zinc-400">
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">pageview</code></td>
              <td className="px-4 py-2">Auto page view tracking or <code className="text-zinc-500">pageView()</code></td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">track</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">track()</code> calls</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">identify</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">identify()</code> calls</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">click</code></td>
              <td className="px-4 py-2">Auto click tracking or <code className="text-zinc-500">{'<TrackClick>'}</code></td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">web_vital</code></td>
              <td className="px-4 py-2"><code className="text-zinc-500">{'<WebVitals />'}</code> component</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">session_start</code></td>
              <td className="px-4 py-2">New session detected</td>
            </tr>
            <tr className="border-b border-white/[0.04]">
              <td className="px-4 py-2"><code className="text-cyan-400">session_end</code></td>
              <td className="px-4 py-2">Page unload or visibility change</td>
            </tr>
            <tr>
              <td className="px-4 py-2"><code className="text-cyan-400">session_heartbeat</code></td>
              <td className="px-4 py-2">Every 30 seconds while active</td>
            </tr>
          </tbody>
        </table>
      </div>

      <ProseH2 id="standalone-client">Standalone client</ProseH2>
      <ProseP>
        If you're not using React, initialize the client directly:
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`import { initAnalytics, track, identify } from '@summoniq/signalsplash-client-sdk';

initAnalytics({
  appId: 'your-app-id',
  endpoint: 'https://api.signalsplash.com/api/events',
});

track('page_loaded');
identify('user_123', { email: 'user@example.com' });`}
      </pre>
      <ProseP>
        The standalone client exposes the same <code className="text-cyan-400">track</code>,{' '}
        <code className="text-cyan-400">pageView</code>,{' '}
        <code className="text-cyan-400">identify</code>, and{' '}
        <code className="text-cyan-400">reset</code> functions as module-level exports.
      </ProseP>
    </ProseLayout>
  );
}
