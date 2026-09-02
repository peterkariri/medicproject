'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Wraps a block in Animista's scale-in-hor-center animation (globals.css),
 * triggered the same way `Reveal` triggers — an IntersectionObserver, once,
 * with a `prefers-reduced-motion` bypass — rather than playing the instant
 * the element mounts. Kept as its own component instead of a `Reveal`
 * variant: the two use different mechanics (a CSS keyframe class swap here,
 * inline transition classes there) and stay clearer apart.
 */
export function ScaleInSection({ children, className }: { children: ReactNode; className?: string }) {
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
      className={cn('origin-center', shown ? 'scale-in-hor-center' : 'scale-x-0', className)}
    >
      {children}
    </div>
  );
}
