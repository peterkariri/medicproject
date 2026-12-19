'use client';

import { useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useInView } from './useInView';

/**
 * A photograph's entrance: it fades up while settling from a slight zoom, the
 * first time it comes into view. The frame (shape, shadow) stays still and clips
 * the picture, so only the image inside it moves. Where the browser supports
 * view-driven animations, the picture also drifts gently through the frame as
 * it crosses the screen (`.photo-drift`, globals.css).
 */
export function PhotoReveal({
  children,
  className,
  drift = true,
}: {
  children: ReactNode;
  className?: string;
  /** Off for pictures whose edges matter — a screenshot's labels, say. */
  drift?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const position = useInView(ref);

  return (
    <div ref={ref} className={cn('relative overflow-hidden', className)}>
      <div className={drift ? 'photo-drift' : undefined}>
        <div
          className={cn(
            'transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
            position === 'in' ? 'scale-100 opacity-100' : 'scale-[1.03] opacity-0',
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
