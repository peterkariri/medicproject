import { cn } from '@/lib/cn';

/**
 * A short label above a heading, set still.
 *
 * This used to animate in letter by letter, uppercased and widely tracked —
 * eighteen of them across the site, each one spelling itself out as it
 * scrolled into view. Labels exist to orient, and a label that performs pulls
 * the eye away from the heading it introduces. It now renders as plain
 * sentence-case text in the brand teal, and the name is kept so the call
 * sites need no change.
 */
export function KineticText({ text, className }: { text: string; className?: string }) {
  return <span className={cn('block font-display font-semibold', className)}>{text}</span>;
}
