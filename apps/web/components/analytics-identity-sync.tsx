"use client";

import { useEffect } from "react";
import { useAnalytics } from "@summoniq/signalsplash-client-sdk/react";
import { useSession } from "@/lib/auth/client";

export function AnalyticsIdentitySync() {
  const { identify, reset } = useAnalytics();
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (isPending) return;

    const user = session?.user;
    if (!user) {
      reset();
      return;
    }

    const identifiedUser = user;
    let cancelled = false;

    identify(identifiedUser.id, {
      email: identifiedUser.email,
      name: identifiedUser.name ?? undefined,
    });

    async function syncBillingTraits() {
      try {
        const response = await fetch('/api/account', { cache: 'no-store' });
        if (!response.ok) return;
        const data = await response.json() as {
          billing?: {
            plan?: string | null;
            planLabel?: string | null;
            hasProAccess?: boolean;
            stripeSubscriptionStatus?: string | null;
          };
        };
        if (cancelled) return;
        identify(identifiedUser.id, {
          email: identifiedUser.email,
          name: identifiedUser.name ?? undefined,
          plan: data.billing?.plan ?? undefined,
          planLabel: data.billing?.planLabel ?? undefined,
          billingStatus: data.billing?.stripeSubscriptionStatus ?? undefined,
          hasProAccess: data.billing?.hasProAccess ?? false,
        });
      } catch {}
    }

    syncBillingTraits();

    return () => {
      cancelled = true;
    };
  }, [identify, isPending, reset, session?.user]);

  return null;
}
