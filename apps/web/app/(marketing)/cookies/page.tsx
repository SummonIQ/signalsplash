import type { Metadata } from 'next';
import {
  ProseLayout, ProseH1, ProseH2, ProseP, ProseUl, ProseLi, ProseMeta,
} from '../components/prose-layout';

export const metadata: Metadata = {
  title: 'Cookie Policy',
  description: 'How SignalSplash uses (and mostly avoids) cookies.',
};

export default function CookiesPage() {
  return (
    <ProseLayout>
      <ProseH1>Cookie Policy</ProseH1>
      <ProseMeta date="April 10, 2026" />

      <ProseP>
        SignalSplash is designed to work without cookies. Our analytics SDK collects
        data using privacy-preserving techniques that do not rely on persistent
        browser storage.
      </ProseP>

      <ProseH2>What we don't use</ProseH2>
      <ProseP>
        We do not set any third-party tracking cookies. We do not use advertising
        cookies, cross-site tracking pixels, or fingerprinting technologies on the
        websites of our customers.
      </ProseP>

      <ProseH2>Session identification</ProseH2>
      <ProseP>
        To distinguish between sessions and count unique visitors without cookies,
        we use a short-lived, hashed combination of anonymised signals (such as a
        salted hash of the IP address and user agent). This identifier is never
        stored on your device and cannot be used to track you across sites.
      </ProseP>

      <ProseH2>The SignalSplash dashboard (signalsplash.com)</ProseH2>
      <ProseP>
        When you log in to the SignalSplash dashboard, we set the following
        strictly-necessary cookies:
      </ProseP>
      <ProseUl>
        <ProseLi>
          <strong className="text-zinc-300">better-auth.session_token</strong> — an
          encrypted session cookie that keeps you logged in. It expires after 7 days
          of inactivity and is set with <code className="text-cyan-400">HttpOnly</code>,{' '}
          <code className="text-cyan-400">Secure</code>, and{' '}
          <code className="text-cyan-400">SameSite=Lax</code> attributes.
        </ProseLi>
        <ProseLi>
          <strong className="text-zinc-300">better-auth.session_data</strong> — a short-lived
          client-readable cache of your session (5 minutes) to reduce round-trips to
          the server.
        </ProseLi>
      </ProseUl>
      <ProseP>
        These cookies are essential for the dashboard to function. You cannot opt out
        of them while logged in, but they are deleted when you sign out.
      </ProseP>

      <ProseH2>No cookie consent banner?</ProseH2>
      <ProseP>
        Because we only use strictly-necessary cookies on the dashboard (accessible
        only to authenticated users), and zero cookies on customer-facing analytics
        collection, we do not show a consent banner. If you believe this needs to
        change for your jurisdiction, please contact us.
      </ProseP>

      <ProseH2>Changes to this policy</ProseH2>
      <ProseP>
        We will update this page if our cookie usage changes. The "last updated"
        date at the top of this page always reflects the most recent revision.
      </ProseP>

      <ProseH2>Contact</ProseH2>
      <ProseP>
        Questions? Email us at{' '}
        <a href="mailto:privacy@signalsplash.com" className="text-cyan-400 hover:underline">
          privacy@signalsplash.com
        </a>.
      </ProseP>
    </ProseLayout>
  );
}
