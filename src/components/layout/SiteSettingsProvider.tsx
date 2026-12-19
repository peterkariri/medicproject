'use client';

import type { ReactNode } from 'react';
import { applySettings, type SiteSettings } from '@/lib/calendar';

/**
 * Hands the admin's calendar and form links to the browser, so client
 * components (the header's "where the year is" banner, the home page's
 * pathway) read the same values the server rendered with. Applied during
 * render, before any child reads them; idempotent.
 */
export function SiteSettingsProvider({ settings, children }: { settings: SiteSettings; children: ReactNode }) {
  if (typeof window !== 'undefined') applySettings(settings);
  return <>{children}</>;
}
