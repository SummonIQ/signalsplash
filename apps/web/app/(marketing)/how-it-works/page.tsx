import type { Metadata } from 'next';
import { HowItWorksSection } from '../components/how-it-works-section';
import { CodeSection } from '../components/code-section';

export const metadata: Metadata = {
  title: 'How It Works',
  description: 'Install SignalSplash in minutes. No infrastructure to manage, no complex setup.',
};

export default function HowItWorksPage() {
  return (
    <main className="pt-16">
      <HowItWorksSection />
      <CodeSection />
    </main>
  );
}
