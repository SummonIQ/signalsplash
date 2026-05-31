'use client';

import { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { AnalyticsProvider, WebVitals } from '@summoniq/signalsplash-client-sdk/react';
import type { AnalyticsConfig } from '@summoniq/signalsplash-client-sdk';
import { AnalyticsIdentitySync } from '@/components/analytics-identity-sync';
import { isInternalDashboardPath } from '@/lib/dashboard/internal-activity';

export function SignalSplashAnalyticsProvider({
  children,
  config,
}: {
  children: React.ReactNode;
  config: AnalyticsConfig;
}) {
  const pathname = usePathname();
  const analyticsEnabled = useMemo(() => !isInternalDashboardPath(pathname), [pathname]);

  if (!analyticsEnabled) {
    return children;
  }

  return (
    <AnalyticsProvider config={config}>
      <WebVitals />
      <AnalyticsIdentitySync />
      {children}
    </AnalyticsProvider>
  );
}
