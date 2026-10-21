import { cn } from '@/lib/cn';

/**
 * The globe's threads, drawn large across a closing band: two arcs reaching
 * in from the edge and the coral dot that travels them on the homepage.
 * Drawn in `currentColor`, so they read on the band in either theme.
 *
 * Replaces a stock photo under a 45% brand wash plus a gradient glow — the
 * same treatment as every template's closing call to action.
 */
export function Arcs({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 600 300"
      preserveAspectRatio="xMaxYMax slice"
      className={cn('pointer-events-none absolute inset-0 h-full w-full', className)}
      fill="none"
    >
      <path d="M600 36 C 430 52, 300 168, 252 300" stroke="currentColor" strokeOpacity="0.24" strokeWidth="1.25" />
      <path
        d="M600 112 C 476 124, 392 206, 366 300"
        stroke="currentColor"
        strokeOpacity="0.18"
        strokeWidth="1.25"
        strokeDasharray="3 6"
      />
      <circle cx="423" cy="98" r="3.5" fill="rgb(var(--brand-maroon))" />
    </svg>
  );
}
