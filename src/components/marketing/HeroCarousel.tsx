'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import type { Photo } from '@/lib/photos';

/**
 * Rotating photo background for the hero section.
 *
 * Crossfades between a small set of photographs on a timer, with a slide
 * counter and prev/next controls a visitor can drive directly. Starts on
 * slide 0 on both server and client — the only thing that ever moves the
 * index is a `useEffect` timer or a click, so there is nothing here for
 * hydration to disagree about.
 */
export function HeroCarousel({ photos, intervalMs = 6000 }: { photos: Photo[]; intervalMs?: number }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (photos.length <= 1) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % photos.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [photos.length, intervalMs]);

  const go = (delta: number) => {
    setActive((current) => (current + delta + photos.length) % photos.length);
  };

  return (
    <>
      {photos.map((photo, index) => (
        <Image
          key={photo.src}
          src={photo.src}
          alt={photo.alt}
          fill
          priority={index === 0}
          className={cn(
            'object-cover object-[center_30%] transition-opacity duration-1000 ease-in-out',
            index === active ? 'opacity-100' : 'opacity-0',
          )}
        />
      ))}

      {photos.length > 1 && (
        <>
          <div className="absolute bottom-10 left-1/2 z-10 flex -translate-x-1/2 gap-2 lg:bottom-12 lg:left-[27%] lg:translate-x-0">
            {photos.map((photo, index) => (
              <button
                key={photo.src}
                type="button"
                onClick={() => setActive(index)}
                aria-label={`Show slide ${index + 1}`}
                aria-current={index === active}
                className={cn(
                  'h-1.5 rounded-full shadow-sm transition-all duration-300',
                  index === active ? 'w-6 bg-white' : 'w-1.5 bg-white/45 hover:bg-white/75',
                )}
              />
            ))}
          </div>

          {/* Cinematic counter + prev/next, tucked in the hero's bottom-right corner. */}
          <div className="absolute bottom-10 right-6 z-10 hidden items-center gap-3 lg:flex">
            <span className="font-display text-label-sm tabular-nums text-white/80">
              {String(active + 1).padStart(2, '0')}
              <span className="mx-1 text-white/40">/</span>
              {String(photos.length).padStart(2, '0')}
            </span>
            <div className="flex overflow-hidden rounded-full border border-white/25 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label="Previous slide"
                className="flex h-9 w-9 items-center justify-center text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <Icon name="arrow_back" size={16} />
              </button>
              <span className="w-px bg-white/25" aria-hidden />
              <button
                type="button"
                onClick={() => go(1)}
                aria-label="Next slide"
                className="flex h-9 w-9 items-center justify-center text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <Icon name="arrow_forward" size={16} />
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
