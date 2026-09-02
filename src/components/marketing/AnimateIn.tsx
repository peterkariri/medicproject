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
 * Plays one of the Animista keyframes (globals.css) once, triggered by
 * scroll-into-view — same trigger mechanics as `Reveal` (IntersectionObserver
 * with a scroll-listener fallback, `prefers-reduced-motion` bypass), just a
 * CSS-keyframe class swap instead of Reveal's inline transition classes.
 * Every one of these variants starts its 0% keyframe at opacity:0, so a
 * single `opacity-0` covers the pre-trigger state for all of them.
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
      style={shown && delay ? { animationDelay: `${delay}ms` } : undefined}
      className={cn(shown ? variant : 'opacity-0', className)}
    >
      {children}
    </div>
  );
}
