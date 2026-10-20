'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Direction = 'up' | 'left' | 'right';

/**
 * Every direction settles the same few pixels upward. The direction prop is
 * kept so existing call sites compile, but sliding in from the side was half
 * of what made every section feel like a template; a dissolve doesn't care
 * which way it came from.
 */
const HIDDEN: Record<Direction, string> = {
  up: 'translate-y-2',
  left: 'translate-y-2',
  right: 'translate-y-2',
};

/**
 * Dissolves its children in the first time they scroll into view — a slow
 * fade with an 8px settle, the way a film cuts between scenes, rather than the
 * 40px slide every section used to make. The homepage globe is the one moment
 * of real choreography; this is meant to be felt more than noticed.
 *
 * Reveal must never be the reason content stays invisible, so three things can
 * trigger it: the element already being on screen at mount, an
 * IntersectionObserver, and a passive scroll listener as a backstop for
 * environments where observer callbacks do not fire (hidden or throttled tabs).
 * `prefers-reduced-motion` skips the animation entirely.
 */
export function Reveal({
  children,
  direction = 'up',
  delay = 0,
  className,
}: {
  children: ReactNode;
  direction?: Direction;
  /** Stagger in milliseconds, for grids of cards. */
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    // Reduced motion, or a viewport we cannot measure (hidden tab, print,
    // embedded frame): show the content rather than animating it.
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      window.innerHeight === 0
    ) {
      setShown(true);
      return;
    }

    let done = false;
    const reveal = () => {
      if (done) return;
      done = true;
      setShown(true);
      observer?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };

    const inView = () => {
      const { top, bottom } = node.getBoundingClientRect();
      return top < window.innerHeight - 60 && bottom > 0;
    };

    const onScroll = () => {
      if (inView()) reveal();
    };

    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            (entries) => {
              if (entries.some((entry) => entry.isIntersecting)) reveal();
            },
            { threshold: 0.15, rootMargin: '0px 0px -60px 0px' },
          );

    observer?.observe(node);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    // Anything already on screen reveals on the next frame. The later checks
    // cover deep links to an anchor, where the browser scrolls after mount
    // without necessarily emitting a scroll event.
    const frame = requestAnimationFrame(onScroll);
    const timers = [window.setTimeout(onScroll, 300), window.setTimeout(onScroll, 900)];

    return () => {
      cancelAnimationFrame(frame);
      timers.forEach(window.clearTimeout);
      observer?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div
      ref={ref}
      style={shown && delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={cn(
        'transition-[opacity,transform] duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
        shown ? 'translate-x-0 translate-y-0 opacity-100' : cn('opacity-0', HIDDEN[direction]),
        className,
      )}
    >
      {children}
    </div>
  );
}
