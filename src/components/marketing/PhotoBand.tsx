import Image from 'next/image';
import { cn } from '@/lib/cn';
import type { Photo } from '@/lib/photos';

/**
 * Full-bleed photo background for a hero or CTA band.
 *
 * Renders as the first child of a `relative overflow-hidden` section; the
 * section's actual content must carry its own `relative` wrapper to sit
 * above this. Kept as a single component so every page's hero/CTA gets the
 * same crop treatment and overlay strength instead of each page hand-rolling
 * its own `<Image>` + gradient.
 */
export function PhotoBand({
  photo,
  overlayClassName,
  priority,
}: {
  photo: Photo;
  /** e.g. `bg-surface/70` for a light-readable hero, `bg-primary/85` for a CTA wash. */
  overlayClassName: string;
  priority?: boolean;
}) {
  return (
    <>
      <Image
        src={photo.src}
        alt={photo.alt}
        fill
        priority={priority}
        sizes="100vw"
        className={cn('object-cover', photo.focal ?? 'object-center')}
      />
      <div className={cn('absolute inset-0', overlayClassName)} aria-hidden />
    </>
  );
}
