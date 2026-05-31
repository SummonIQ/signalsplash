'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { appToSlug, isAppSlug } from '@/lib/dashboard/params';
import { DASHBOARD_SECTION_SEGMENTS } from '@/lib/dashboard/dashboard-sections';

/** Switch the dashboard's [app] route segment to a new app id, preserving the rest of the path. */
export function useSwitchApp() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (appId: string) => {
    const newSlug = appToSlug(appId);
    const segments = pathname.split('/').filter(Boolean);
    if (
      segments.length > 0 &&
      (isAppSlug(segments[0]) || DASHBOARD_SECTION_SEGMENTS.has(segments[1] ?? ''))
    ) {
      segments[0] = newSlug;
    } else {
      segments.unshift(newSlug);
    }
    const qs = searchParams.toString();
    router.push('/' + segments.join('/') + (qs ? `?${qs}` : ''));
  };
}
