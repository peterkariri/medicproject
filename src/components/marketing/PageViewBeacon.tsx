'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { isPublicPath } from '@/lib/site';

/**
 * Counts a read of a public page, for the admin console's analytics.
 *
 * Sends the path and nothing else: no cookie is set or read, and the server
 * stores no IP address or user agent (see lib/site-events.ts). A browser
 * that asks not to be tracked — Do Not Track or Global Privacy Control — is
 * not counted at all.
 */
export function PageViewBeacon() {
  const pathname = usePathname();

  useEffect(() => {
    if (!isPublicPath(pathname)) return;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === '1' || nav.globalPrivacyControl) return;

    const body = JSON.stringify({ path: pathname });
    const sent = navigator.sendBeacon?.('/api/events', new Blob([body], { type: 'application/json' }));
    if (!sent) {
      fetch('/api/events', {
        method: 'POST',
        body,
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
      }).catch(() => {});
    }
  }, [pathname]);

  return null;
}
