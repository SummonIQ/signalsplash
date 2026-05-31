'use client';

import { useEffect } from 'react';
import { useAnalytics } from '@summoniq/signalsplash-client-sdk/react';

export function BillingOutcomeTracker({ status }: { status: 'completed' | 'canceled' }) {
  const { track } = useAnalytics();

  useEffect(() => {
    track(status === 'completed' ? 'checkout_completed' : 'checkout_canceled', {
      surface: 'billing',
      plan: 'pro',
    });
  }, [status, track]);

  return null;
}
