'use client';

import { useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useInView } from './useInView';

/**
 * A photograph's entrance: it fades up while settling from a slight zoom, the
 * slow push-in a film uses to open on a scene. The frame (shape, shadow) stays
 * still and clips the picture, so only the image inside it moves.
 *
 * Replaced a pair of "curtain" wipes — a coloured bar flung off the photo, one
 * of them with a 40px blur — which drew the eye to the bar, not the picture.
 */
export function PhotoReveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useInView(ref);

  return (
    <div ref={ref} className={cn('relative overflow-hidden', className)}>
      <div
        className={cn(
          'transition-[opacity,transform] duration-[1600ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
          shown ? 'scale-100 opacity-100' : 'scale-[1.08] opacity-0',
        )}
      >
        {children}
      </div>
    </div>
  );
}
