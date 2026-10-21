'use client';

import { useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useInView, type ViewPosition } from './useInView';

/** Hidden states sit on the side the content will arrive from. */
const STATE: Record<ViewPosition, string> = {
  in: 'translate-y-0 opacity-100',
  below: 'translate-y-7 opacity-0',
  above: '-translate-y-7 opacity-0',
};

/**
 * An entrance that plays every time its content scrolls into view, from the
 * direction it arrives: rising from below as you scroll down, settling from
 * above as you scroll back up (see useInView). Slow and eased-out — the
 * homepage globe is the one big moment, and this is the page breathing
 * around it.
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
        'transition-[opacity,transform] duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
        STATE[position],
        className,
      )}
    >
      {children}
    </div>
  );
}
