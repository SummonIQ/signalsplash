import type { Metadata } from 'next';
import {
  ProseLayout, ProseH1, ProseH2, ProseP, ProseUl, ProseLi, ProseMeta,
} from '../components/prose-layout';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms governing your use of SignalSplash.',
};

export default function TermsPage() {
  return (
    <ProseLayout>
      <ProseH1>Terms of Service</ProseH1>
      <ProseMeta date="April 10, 2026" />

      <ProseP>
        By accessing or using SignalSplash ("the Service"), you agree to be bound by
        these Terms of Service. If you do not agree, do not use the Service.
      </ProseP>

      <ProseH2>1. Use of the Service</ProseH2>
      <ProseP>
        SignalSplash provides analytics infrastructure for web applications. You may
        use the Service to collect and analyse data from your own websites and
        applications. You may not:
      </ProseP>
      <ProseUl>
        <ProseLi>Use the Service to collect data from sites you do not own or control</ProseLi>
        <ProseLi>Attempt to reverse-engineer, scrape, or overload our infrastructure</ProseLi>
        <ProseLi>Resell or sublicense access to the Service without written permission</ProseLi>
        <ProseLi>Use the Service to track minors under 13 without appropriate consent mechanisms</ProseLi>
      </ProseUl>

      <ProseH2>2. Accounts</ProseH2>
      <ProseP>
        You are responsible for keeping your account credentials secure. You must
        notify us immediately at{' '}
        <a href="mailto:support@signalsplash.com" className="text-cyan-400 hover:underline">
          support@signalsplash.com
        </a>{' '}
        if you suspect unauthorised access.
      </ProseP>

      <ProseH2>3. Data ownership</ProseH2>
      <ProseP>
        You retain ownership of all data you collect through the Service. We process
        it solely to provide you with analytics. See our{' '}
        <a href="/privacy" className="text-cyan-400 hover:underline">Privacy Policy</a> for
        details on how we handle that data.
      </ProseP>

      <ProseH2>4. Uptime and availability</ProseH2>
      <ProseP>
        We aim for high availability but do not guarantee any specific uptime SLA
        at this time. We will notify users of planned maintenance where possible.
      </ProseP>

      <ProseH2>5. Pricing and billing</ProseH2>
      <ProseP>
        The Service is currently free during its early access period. Paid tiers
        will be introduced with advance notice. You will never be charged without
        explicit consent.
      </ProseP>

      <ProseH2>6. Termination</ProseH2>
      <ProseP>
        You may close your account at any time. We reserve the right to suspend or
        terminate accounts that violate these terms. Upon termination, your data
        will be deleted within 30 days on request.
      </ProseP>

      <ProseH2>7. Limitation of liability</ProseH2>
      <ProseP>
        The Service is provided "as is". To the maximum extent permitted by law,
        SignalSplash is not liable for any indirect, incidental, or consequential
        damages arising from your use of the Service.
      </ProseP>

      <ProseH2>8. Changes to these terms</ProseH2>
      <ProseP>
        We may update these terms from time to time. Continued use of the Service
        after changes are posted constitutes acceptance. Material changes will be
        announced via email to registered users.
      </ProseP>

      <ProseH2>9. Contact</ProseH2>
      <ProseP>
        Questions about these terms:{' '}
        <a href="mailto:legal@signalsplash.com" className="text-cyan-400 hover:underline">
          legal@signalsplash.com
        </a>
      </ProseP>
    </ProseLayout>
  );
}
