'use client';

import { useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useInView, type ViewPosition } from './useInView';

/** Hidden states sit on the side the content will arrive from. */
const STATE: Record<ViewPosition, string> = {
  in: 'translate-y-0 opacity-100',
  below: 'translate-y-3 opacity-0',
  above: '-translate-y-3 opacity-0',
};

/**
 * A short, quiet entrance the first time content scrolls into view — a small
 * rise and fade — after which it stays put (see useInView).
 */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  /** Stagger in milliseconds, for grids of cards. Applies on the way in. */
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const position = useInView(ref);

  return (
    <div
      ref={ref}
      style={position === 'in' && delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={cn(
        'transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
        STATE[position],
        className,
      )}
    >
      {children}
    </div>
  );
}
