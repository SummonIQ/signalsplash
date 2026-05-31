'use client';

import { Check } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { useAnalytics } from '@summoniq/signalsplash-client-sdk/react';

const plans = [
  {
    name: 'Hobby',
    price: 'Free',
    sub: 'forever',
    description: 'For personal projects and side hustles.',
    cta: 'Get started',
    ctaHref: '/signup',
    featured: false,
    features: [
      '100K events / month',
      '1 app',
      '90-day data retention',
      'Web analytics',
      'User analytics',
      'Community support',
    ],
  },
  {
    name: 'Pro',
    price: '$29',
    sub: '/ month',
    description: 'For growing products that need the full picture.',
    cta: 'Start free trial',
    ctaHref: '/signup?plan=pro',
    featured: true,
    features: [
      '5M events / month',
      'Unlimited apps',
      '1-year data retention',
      'Web + User + Product analytics',
      'Funnels & retention analysis',
      'Web Vitals monitoring',
      'Server SDK + read API access',
      'Managed API keys',
      'Email support',
    ],
  },
  {
    name: 'Scale',
    price: '$99',
    sub: '/ month',
    description: 'For high-traffic products with advanced needs.',
    cta: 'Contact sales',
    ctaHref: 'mailto:sales@signalsplash.com',
    featured: false,
    features: [
      '50M events / month',
      'Unlimited apps',
      'Unlimited data retention',
      'Everything in Pro',
      'SSO / SAML',
      'Custom data export',
      'SLA guarantee',
      'Dedicated support',
    ],
  },
];

export function PricingSection() {
  const { track } = useAnalytics();

  useEffect(() => {
    track('upgrade_cta_viewed', { surface: 'pricing', plan: 'pro' });
  }, [track]);

  return (
    <section id="pricing" className="py-28 px-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-16 text-center">
          <p className="mb-3 text-sm font-medium uppercase tracking-widest text-cyan-400">
            Pricing
          </p>
          <h2 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Simple, transparent pricing
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-zinc-400">
            Start free. Scale as you grow. No per-seat pricing, no hidden fees.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`relative flex flex-col rounded-2xl p-8 ${
                plan.featured
                  ? 'gradient-border bg-[#0f0f12] shadow-[0_0_60px_rgba(34,211,238,0.08)]'
                  : 'border border-white/[0.06] bg-white/[0.02]'
              }`}
            >
              {plan.featured && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                  <span className="rounded-full bg-cyan-400 px-4 py-1 text-xs font-semibold text-zinc-900">
                    Most popular
                  </span>
                </div>
              )}

              <div className="mb-8">
                <p className="text-sm font-semibold uppercase tracking-wide text-zinc-400">
                  {plan.name}
                </p>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-4xl font-bold text-white">{plan.price}</span>
                  <span className="text-zinc-500">{plan.sub}</span>
                </div>
                <p className="mt-2 text-sm text-zinc-500">{plan.description}</p>
              </div>

              <ul className="mb-8 flex-1 space-y-3">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-3 text-sm text-zinc-300">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                    {f}
                  </li>
                ))}
              </ul>

              <Link
                href={plan.ctaHref}
                onClick={() => {
                  if (plan.name === 'Pro') {
                    track('upgrade_cta_clicked', { surface: 'pricing', plan: 'pro' });
                  }
                }}
                className={`block rounded-xl px-6 py-3 text-center text-sm font-semibold transition-all ${
                  plan.featured
                    ? 'bg-cyan-400 text-zinc-900 hover:bg-cyan-300 hover:shadow-[0_0_20px_rgba(34,211,238,0.3)]'
                    : 'border border-white/10 bg-white/5 text-white hover:bg-white/10'
                }`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>

        <p className="mt-8 text-center text-sm text-zinc-600">
          Pro includes a 14-day free trial through Stripe billing.
        </p>
      </div>
    </section>
  );
}
