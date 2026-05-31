import type { Metadata } from 'next';
import { PricingSection } from '../components/pricing-section';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Simple, transparent pricing. Start free, scale as you grow.',
};

export default function PricingPage() {
  return (
    <main className="pt-16">
      <PricingSection />
    </main>
  );
}
