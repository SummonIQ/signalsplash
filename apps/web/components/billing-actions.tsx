'use client';

import { useEffect, useState } from 'react';
import { useAnalytics } from '@summoniq/signalsplash-client-sdk/react';

type BillingActionsProps = {
  hasProAccess: boolean;
  hasStripeCustomer: boolean;
  billingEnabled: boolean;
};

export function BillingActions({ hasProAccess, hasStripeCustomer, billingEnabled }: BillingActionsProps) {
  const { track } = useAnalytics();
  const [loading, setLoading] = useState<'checkout' | 'portal' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!hasProAccess && billingEnabled) {
      track('upgrade_cta_viewed', { surface: 'billing', plan: 'pro' });
    }
  }, [billingEnabled, hasProAccess, track]);

  async function openBillingFlow(path: '/api/billing/checkout' | '/api/billing/portal', mode: 'checkout' | 'portal') {
    setLoading(mode);
    setError(null);

    if (mode === 'checkout') {
      track('dashboard_billing_upgrade_clicked');
      track('upgrade_cta_clicked', { surface: 'billing', plan: 'pro' });
      track('checkout_started', { surface: 'billing', plan: 'pro' });
    } else {
      track('dashboard_billing_portal_opened');
    }

    try {
      const response = await fetch(path, { method: 'POST' });
      const data = await response.json();
      if (!response.ok || !data?.url) {
        throw new Error(data?.error ?? 'Something went wrong.');
      }

      track(mode === 'checkout' ? 'dashboard_billing_checkout_redirected' : 'dashboard_billing_portal_redirected');
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setLoading(null);
    }
  }

  return (
    <div className="space-y-3">
      {!billingEnabled ? (
        <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-200">
          Billing is not configured in this environment yet.
        </div>
      ) : null}

      {hasProAccess ? (
        <button
          type="button"
          onClick={() => openBillingFlow('/api/billing/portal', 'portal')}
          disabled={!billingEnabled || loading !== null || !hasStripeCustomer}
          className="inline-flex items-center justify-center rounded-lg bg-cyan-400 px-4 py-2 text-sm font-medium text-zinc-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading === 'portal' ? 'Opening portal…' : 'Manage billing'}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => openBillingFlow('/api/billing/checkout', 'checkout')}
          disabled={!billingEnabled || loading !== null}
          className="inline-flex items-center justify-center rounded-lg bg-cyan-400 px-4 py-2 text-sm font-medium text-zinc-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading === 'checkout' ? 'Redirecting…' : 'Upgrade to Pro'}
        </button>
      )}

      {error ? <p className="text-sm text-red-400">{error}</p> : null}
    </div>
  );
}
