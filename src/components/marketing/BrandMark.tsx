import { cn } from '@/lib/cn';

/**
 * The Global Health Me globe, on its own.
 *
 * Generated from the same world geometry as the homepage's PairingGlobe —
 * teal sphere, white coastlines, Africa and Europe facing — so the mark beside
 * the name and the globe in the hero are visibly the same object.
 *
 * This replaced logo-mark.png, which was a crop of the full logo that caught
 * the start of the wordmark: every page showed the globe with "Globa" sliced
 * off its edge. The original art can't be cropped cleanly, because the word
 * "Global" overlaps the globe; drawing the globe from geometry was the only
 * way to get it alone.
 *
 * Plain `<img>`: it is a static SVG at icon size, so next/image has nothing to
 * optimise.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/globe-mark.svg" alt="" className="h-full w-full" />
    </span>
  );
}
