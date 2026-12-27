'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { readConsent } from '@/lib/consent';

// `document.referrer` never changes during client-side navigation: report it only once.
let referrerReported = false;

/** No visitor cookie: only the consent decision is persisted. */
export function PageViewTracker() {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    // Recheck on navigation in case consent expired or was withdrawn in another tab.
    if (lastPath.current === pathname || !readConsent(document.cookie)?.analytics) return;
    lastPath.current = pathname;
    const referrer =
      !referrerReported && document.referrer ? new URL(document.referrer).origin : undefined;
    referrerReported = true;
    const body = JSON.stringify({ path: pathname, referrer });
    navigator.sendBeacon?.('/api/track', new Blob([body], { type: 'application/json' }));
  }, [pathname]);

  return null;
}
