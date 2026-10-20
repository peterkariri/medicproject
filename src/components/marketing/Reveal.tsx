'use client';

import { useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useInView } from './useInView';

/**
 * Dissolves its children in the first time they scroll into view — a slow
 * fade with an 8px settle, the way a film cuts between scenes, rather than a
 * slide. The homepage globe is the one moment of real choreography; this is
 * meant to be felt more than noticed.
 */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  /** Stagger in milliseconds, for grids of cards. */
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useInView(ref);

  return (
    <div
      ref={ref}
      style={shown && delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={cn(
        'transition-[opacity,transform] duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
        shown ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0',
        className,
      )}
    >
      {children}
    </div>
  );
}
