import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ProseLayout, ProseH1, ProseH2, ProseP, ProseUl, ProseLi, ProseMeta,
} from '../../components/prose-layout';

export const metadata: Metadata = {
  title: 'Contact & Support',
  description: 'Get help with SignalSplash. Reach us by email for bugs, feature requests, or data privacy questions.',
};

export default function SupportPage() {
  return (
    <ProseLayout backHref="/help" backLabel="Back to Help Center">
      <ProseH1>Contact & Support</ProseH1>
      <ProseP>
        We're a small team and we read every message. Here's how to reach us.
      </ProseP>
      <ProseMeta date="2026-04-12" />

      <ProseH2 id="general-support">General support</ProseH2>
      <ProseP>
        For bugs, questions, or feature requests:
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`support@signalsplash.com`}
      </pre>
      <ProseP>
        We usually respond within one business day. Include your app ID and a description
        of what you're seeing — screenshots or console errors help us debug faster.
      </ProseP>

      <ProseH2 id="privacy-requests">Privacy & data requests</ProseH2>
      <ProseP>
        For data deletion requests, GDPR inquiries, or privacy-related questions:
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`privacy@signalsplash.com`}
      </pre>
      <ProseP>
        See our <Link href="/privacy" className="text-cyan-400 hover:underline">Privacy Policy</Link> for
        details on what data we collect and how it's stored.
      </ProseP>

      <ProseH2 id="what-to-include">What to include in a bug report</ProseH2>
      <ProseUl>
        <ProseLi>Your app ID</ProseLi>
        <ProseLi>What you expected to happen vs what actually happened</ProseLi>
        <ProseLi>Steps to reproduce the issue</ProseLi>
        <ProseLi>Browser and OS version</ProseLi>
        <ProseLi>Console errors or network tab screenshots (if relevant)</ProseLi>
      </ProseUl>

      <ProseH2 id="resources">Resources</ProseH2>
      <ProseUl>
        <ProseLi><Link href="/help/getting-started" className="text-cyan-400 hover:underline">Quickstart guide</Link> — get up and running in 5 minutes</ProseLi>
        <ProseLi><Link href="/help/sdk" className="text-cyan-400 hover:underline">SDK reference</Link> — full API documentation</ProseLi>
        <ProseLi><Link href="/help/dashboard" className="text-cyan-400 hover:underline">Dashboard guide</Link> — understanding your metrics</ProseLi>
        <ProseLi><Link href="/terms" className="text-cyan-400 hover:underline">Terms of Service</Link></ProseLi>
        <ProseLi><Link href="/privacy" className="text-cyan-400 hover:underline">Privacy Policy</Link></ProseLi>
        <ProseLi><Link href="/cookies" className="text-cyan-400 hover:underline">Cookie Policy</Link></ProseLi>
      </ProseUl>
    </ProseLayout>
  );
}
