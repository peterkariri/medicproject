'use client';

import { useEffect, useState } from 'react';
import { useTheme } from '@/components/layout/ThemeProvider';

/**
 * Colour-scheme control for the marketing surface.
 *
 * From the `sm` breakpoint up the label is a word, which is clearer than a
 * sun that may or may not mean "currently light" or "switch to light". On a
 * phone the bar has no room for a word beside "How to apply" and the menu, so
 * it becomes a 40px icon button — inline SVG, so the public pages stay free
 * of the icon font. Either way the accessible name says what pressing it does.
 * (It used to be hidden below `sm` entirely, leaving phones with no switch.)
 *
 * Inert until mounted: the theme is only known on the client, so rendering a
 * label or icon during SSR would guarantee a hydration mismatch.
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
        'inline-flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant/50 text-on-surface-variant transition-colors hover:border-primary/40 hover:text-primary sm:h-auto sm:w-auto sm:px-3 sm:py-1.5 sm:text-label-sm ' +
        (className ?? '')
      }
    >
      {/* A word from sm up. It reserves the longer word's width so the
          header never reflows on toggle, and stays empty until the theme is
          known. */}
      <span className="hidden min-w-[2.5rem] text-center sm:inline">{mounted ? (isDark ? 'Light' : 'Dark') : ''}</span>
      {/* An icon on phones: the moon to go dark, the sun to go light. */}
      {mounted && (
        <svg aria-hidden viewBox="0 0 24 24" className="h-[18px] w-[18px] sm:hidden" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          {isDark ? (
            <>
              <circle cx="12" cy="12" r="4.2" />
              <path d="M12 2.5v2.2M12 19.3v2.2M4.7 4.7l1.6 1.6M17.7 17.7l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.7 19.3l1.6-1.6M17.7 6.3l1.6-1.6" />
            </>
          ) : (
            <path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1Z" />
          )}
        </svg>
      )}
    </button>
  );
}
