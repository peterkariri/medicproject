'use client';

import { useEffect, useState } from 'react';
import { useTheme } from '@/components/layout/ThemeProvider';

/**
 * Colour-scheme control for the marketing surface.
 *
 * The signed-in app uses an icon button for this; out here the label is a word,
 * which keeps the public pages free of the icon font and is a good deal clearer
 * than a sun that may or may not mean "currently light" or "switch to light".
 *
 * Inert until mounted: the theme is only known on the client, so rendering the
 * label during SSR would guarantee a hydration mismatch.
 */
export function ThemeSwitch({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = mounted && theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={isDark}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={
        'hidden rounded-full border border-outline-variant/50 px-3 py-1.5 text-label-sm text-on-surface-variant transition-colors hover:border-primary/40 hover:text-primary sm:inline-flex ' +
        (className ?? '')
      }
    >
      {/* Reserves the width of the longer word so the header never reflows on
          toggle, and stays empty until the theme is known. */}
      <span className="min-w-[2.5rem] text-center">{mounted ? (isDark ? 'Light' : 'Dark') : ''}</span>
    </button>
  );
}
