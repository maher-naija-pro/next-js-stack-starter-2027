'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

// `document.referrer` never changes during client-side navigation: report it only once.
let referrerReported = false;

/** Counts page views without cookies (see src/lib/analytics.ts). */
export function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    const referrer = referrerReported ? undefined : document.referrer || undefined;
    referrerReported = true;
    const body = JSON.stringify({ path: pathname, referrer });
    navigator.sendBeacon?.('/api/track', new Blob([body], { type: 'application/json' }));
  }, [pathname]);

  return null;
}
