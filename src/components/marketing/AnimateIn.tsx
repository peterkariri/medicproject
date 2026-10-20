'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type AnimateInVariant =
  | 'slide-in-elliptic-top-fwd'
  | 'tilt-in-fwd-bl'
  | 'roll-in-right'
  | 'roll-in-bottom'
  | 'swing-in-top-fwd';

/**
 * Dissolves its children in on scroll — the same slow fade-and-settle as
 * `Reveal`, with the same trigger mechanics.
 *
 * This used to play Animista keyframes: rolls, swings, tilts and elliptic
 * slides, a different one on each card. Every card arriving with its own
 * acrobatics is the opposite of cinematic — film dissolves, it doesn't
 * cartwheel — so every variant now resolves to one quiet dissolve. `variant`
 * stays in the signature so the call sites keep compiling; it no longer
 * changes anything.
 */
export function AnimateIn({
  variant,
  children,
  className,
  delay = 0,
}: {
  variant: AnimateInVariant;
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
            { threshold: 0.2 },
          );

    observer?.observe(node);
    window.addEventListener('scroll', onScroll, { passive: true });
    const frame = requestAnimationFrame(onScroll);

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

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
