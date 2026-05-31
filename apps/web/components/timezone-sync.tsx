'use client';

import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

const TIMEZONE_STORAGE_KEY = 'signalsplash.dashboard.timezone';
const TIMEZONE_COOKIE_NAME = 'signalsplash_tz';

export function TimezoneSync() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

    try {
      window.localStorage.setItem(TIMEZONE_STORAGE_KEY, tz);
    } catch {}

    const encoded = encodeURIComponent(tz);
    if (!document.cookie.includes(`${TIMEZONE_COOKIE_NAME}=${encoded}`)) {
      document.cookie = `${TIMEZONE_COOKIE_NAME}=${encoded}; Path=/; Max-Age=31536000; SameSite=Lax`;
    }

    if (!searchParams.has('tz')) return;

    const params = new URLSearchParams(searchParams.toString());
    params.delete('tz');
    const next = params.toString();
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  }, [pathname, router, searchParams]);

  return null;
}
