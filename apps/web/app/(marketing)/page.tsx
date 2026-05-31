import type { Metadata } from 'next';
import { HeroSection } from './components/hero-section';
import { FeaturesSection } from './components/features-section';
import { HowItWorksSection } from './components/how-it-works-section';
import { CodeSection } from './components/code-section';
import { PricingSection } from './components/pricing-section';
import { CtaSection } from './components/cta-section';

export const metadata: Metadata = {
  alternates: { canonical: 'https://signalsplash.com' },
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'SignalSplash',
            url: 'https://signalsplash.com',
            applicationCategory: 'AnalyticsApplication',
            operatingSystem: 'Web',
            description:
              'Web, user, and product analytics in one seamless platform. Track everything that matters. Understand your users. Ship with confidence.',
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'USD',
            },
          }),
        }}
      />
      {/* Break out of the marketing layout's max-w-6xl so each section's
          full-bleed background (canvas/grid/glow) spans the viewport. The
          inner content of each section applies its own max-width container. */}
      <main className="relative w-screen -mx-[calc(50vw-50%)]">
        <HeroSection />
        <FeaturesSection />
        <HowItWorksSection />
        <CodeSection />
        <PricingSection />
        <CtaSection />
      </main>
    </>
  );
}
