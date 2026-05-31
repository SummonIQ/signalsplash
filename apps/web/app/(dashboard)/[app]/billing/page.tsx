import type { Metadata } from 'next';
import { Check } from 'lucide-react';
import { redirect } from 'next/navigation';
import { BillingActions } from '@/components/billing-actions';
import { BillingOutcomeTracker } from '@/components/billing-outcome-tracker';
import { DashboardPage } from '@/components/dashboard-page';
import { getCurrentUser } from '@/lib/auth/current-user';
import { HOBBY_PLAN, PRO_PLAN, hasProAccess, planLabel } from '@/lib/billing/plans';
import { isBillingConfigured, isStripeTestMode } from '@/lib/billing/stripe';

export const metadata: Metadata = {
  title: 'Billing — SignalSplash',
};

function formatDate(value: Date | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(value);
}

function formatSubscriptionStatus(value: string | null | undefined) {
  if (!value) return null;
  return value
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

const billingPlans = [
  {
    id: HOBBY_PLAN,
    name: 'Hobby',
    price: 'Free',
    sub: '',
    description: 'For personal projects and side hustles.',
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
    id: PRO_PLAN,
    name: 'Pro',
    price: '$29',
    sub: '/ month',
    description: 'For growing products that need direct data access and the full dashboard.',
    features: [
      '5M events / month',
      'Unlimited apps',
      '1-year data retention',
      'Web + User + Product analytics',
      'Funnels & retention analysis',
      'Web Vitals monitoring',
      'Server SDK + read API access',
      'Managed API keys',
      'Priority email support',
    ],
  },
] as const;

const maxFeatureCount = Math.max(...billingPlans.map((plan) => plan.features.length));

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; canceled?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const params = await searchParams;
  const proActive = hasProAccess(user);
  const billingConfigured = isBillingConfigured();
  const stripeTestMode = isStripeTestMode();
  const currentPlan = proActive ? PRO_PLAN : HOBBY_PLAN;
  const currentStatusLabel = proActive ? formatSubscriptionStatus(user.stripeSubscriptionStatus) ?? 'Active' : null;

  return (
    <DashboardPage
      title="Billing"
      description="Upgrade to Pro for server SDK access, API keys, and paid account features."
    >
      {params.success === '1' ? (
        <>
          <BillingOutcomeTracker status="completed" />
          <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-4 text-sm text-emerald-200">
            Checkout completed. Stripe will finish syncing your subscription in a few seconds.
          </div>
        </>
      ) : null}

      {params.canceled === '1' ? (
        <>
          <BillingOutcomeTracker status="canceled" />
          <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-200">
            Checkout was canceled. Your plan was not changed.
          </div>
        </>
      ) : null}

      {stripeTestMode ? (
        <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-200">
          Stripe is currently running in test mode in this environment.
        </div>
      ) : null}

      <div className="mx-auto grid max-w-[46.2rem] gap-5 xl:grid-cols-2">
        {billingPlans.map((plan) => {
          const isCurrent = currentPlan === plan.id;
          const isProPlan = plan.id === PRO_PLAN;

          return (
            <div
              key={plan.id}
              className={`rounded-2xl border dashboard-card px-5 py-4 ${
                isCurrent
                  ? 'dashboard-card-cyan'
                  : 'dashboard-card-violet dashboard-card-border-only'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-cyan-400">{plan.name}</p>
                  <div className="mt-4 flex items-end gap-2">
                    <h2 className="text-3xl font-semibold text-white">{plan.price}</h2>
                    {plan.sub ? <span className="pb-1 text-sm text-zinc-500">{plan.sub}</span> : null}
                  </div>
                  <p className="mt-2 text-sm text-zinc-500">{plan.description}</p>
                </div>
                {isCurrent ? (
                  <span className="whitespace-nowrap rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-300">
                    Current plan
                  </span>
                ) : null}
              </div>

              <ul className="mt-5 space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sm text-zinc-200">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                    <span>{feature}</span>
                  </li>
                ))}
                {Array.from({ length: maxFeatureCount - plan.features.length }).map((_, index) => (
                  <li key={`${plan.id}-spacer-${index}`} aria-hidden="true" className="h-5" />
                ))}
              </ul>

              {isProPlan && isCurrent && user.billingPeriodEndsAt ? (
                <div className="mt-5 rounded-xl border border-white/[0.06] bg-black/20 px-4 py-3">
                  <p className="text-xs uppercase tracking-widest text-zinc-500">Billing period ends</p>
                  <p className="mt-1 text-sm text-white">{formatDate(user.billingPeriodEndsAt)}</p>
                  {currentStatusLabel ? (
                    <p className="mt-1 text-xs text-zinc-500">Status: {currentStatusLabel}</p>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-5">
                {isProPlan ? (
                  <>
                    {!proActive ? (
                      <p className="mb-3 text-sm text-zinc-500">
                        Pro includes the server SDK, managed API keys, and direct read access to your analytics data.
                      </p>
                    ) : null}
                    <BillingActions
                      hasProAccess={proActive}
                      hasStripeCustomer={Boolean(user.stripeCustomerId)}
                      billingEnabled={billingConfigured}
                    />
                  </>
                ) : (
                  <div className="rounded-xl border border-white/[0.06] bg-black/20 px-4 py-3">
                    <p className="text-sm font-medium text-white">
                      {isCurrent ? 'You are currently on Hobby.' : `Your current plan is ${planLabel(user)}.`}
                    </p>
                    <p className="mt-1 text-sm text-zinc-500">
                      Keep using the included dashboard features, or upgrade to Pro when you need API access.
                    </p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </DashboardPage>
  );
}
