import { cn } from '@/lib/cn';

/**
 * The wordmark's monogram.
 *
 * Replaces the hospital glyph the marketing surface used to borrow from the
 * icon font: a lettermark carries the brand at any size, needs no webfont to
 * have loaded, and does not read as "generic medical clip-art" the way a cross
 * or a stethoscope does.
 */
export function BrandMark({
  className,
  tone = 'navy',
}: {
  className?: string;
  /** `light` inverts the mark for use on navy — the footer and the auth panel. */
  tone?: 'navy' | 'light';
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display text-label-md font-bold tracking-tight',
        tone === 'navy' ? 'bg-primary text-on-primary' : 'bg-on-primary text-primary',
        className,
      )}
    >
      GH
    </span>
  );
}
