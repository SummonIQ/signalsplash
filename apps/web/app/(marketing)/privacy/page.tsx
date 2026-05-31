import type { Metadata } from 'next';
import {
  ProseLayout, ProseH1, ProseH2, ProseP, ProseUl, ProseLi, ProseMeta,
} from '../components/prose-layout';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How SignalSplash collects, uses, and protects your data.',
};

export default function PrivacyPage() {
  return (
    <ProseLayout>
      <ProseH1>Privacy Policy</ProseH1>
      <ProseMeta date="April 10, 2026" />

      <ProseP>
        SignalSplash ("we", "our", "us") provides web, user, and product analytics
        tooling. This policy explains what data we collect, how we use it, and what
        rights you have.
      </ProseP>

      <ProseH2>Data we collect</ProseH2>
      <ProseP>
        When a visitor lands on a website that uses the SignalSplash SDK, we
        automatically collect the following:
      </ProseP>
      <ProseUl>
        <ProseLi>Page URL and referrer</ProseLi>
        <ProseLi>Anonymised IP address (used only to derive country/city, never stored in full)</ProseLi>
        <ProseLi>User-agent string (used to infer device type, browser, and OS)</ProseLi>
        <ProseLi>Screen resolution and viewport size</ProseLi>
        <ProseLi>UTM campaign parameters</ProseLi>
        <ProseLi>Core Web Vitals (LCP, CLS, INP, TTFB)</ProseLi>
        <ProseLi>Custom events fired by the developer via <code className="text-cyan-400">track()</code></ProseLi>
      </ProseUl>
      <ProseP>
        We do not collect passwords, payment details, or any personal information
        beyond what is listed above unless explicitly passed by the developer via
        the <code className="text-cyan-400">identify()</code> call.
      </ProseP>

      <ProseH2>How we use your data</ProseH2>
      <ProseUl>
        <ProseLi>To provide analytics dashboards to the website operator</ProseLi>
        <ProseLi>To detect and deduplicate sessions and unique visitors</ProseLi>
        <ProseLi>To compute aggregated, anonymised statistics</ProseLi>
        <ProseLi>To improve SignalSplash reliability and performance</ProseLi>
      </ProseUl>
      <ProseP>
        We do not sell data to third parties, use it for advertising, or share it
        with any external analytics platforms.
      </ProseP>

      <ProseH2>Data retention</ProseH2>
      <ProseP>
        Raw analytics events are retained for 12 months. Aggregated reports are
        retained indefinitely. Account data is deleted within 30 days of account
        closure upon request.
      </ProseP>

      <ProseH2>Your rights</ProseH2>
      <ProseP>
        If you are a visitor to a site powered by SignalSplash, you can request
        deletion of any data associated with your session by contacting the website
        operator. If you are a SignalSplash account holder, you can request
        export or deletion of your account data at any time by emailing us.
      </ProseP>

      <ProseH2>Security</ProseH2>
      <ProseP>
        All data is transmitted over TLS. Our database is hosted on Neon (PostgreSQL)
        with encrypted connections. Access is restricted to authenticated team members.
      </ProseP>

      <ProseH2>Contact</ProseH2>
      <ProseP>
        For privacy-related questions:{' '}
        <a href="mailto:privacy@signalsplash.com" className="text-cyan-400 hover:underline">
          privacy@signalsplash.com
        </a>
      </ProseP>
    </ProseLayout>
  );
}
