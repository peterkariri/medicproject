import { cn } from '@/lib/cn';

/**
 * The wordmark's monogram — the Global Health Me globe mark.
 *
 * A plain `<img>` rather than `next/image`: this is a small, already-optimised
 * static PNG shown at icon sizes, so there is nothing for Next's build-time
 * optimiser to usefully do here, and it needs `sharp` (not a dependency of
 * this project) to generate a static import's blur placeholder — pulling
 * that in as a native dependency for one icon isn't worth it.
 *
 * The mark carries its own colour (the brand teal, baked into the source
 * art), so unlike the lettermark it replaced there is no light/navy variant
 * to switch between; it reads the same on any surface this app puts behind
 * it.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo-mark.png" alt="" className="h-full w-full object-contain" />
    </span>
  );
}
