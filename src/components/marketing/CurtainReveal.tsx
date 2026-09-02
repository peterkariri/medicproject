'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type CurtainVariant = 'scale-out-hor-left' | 'slide-out-blurred-top';

/**
 * A solid bar covers the section on load; scrolling it into view plays the
 * bar's exit keyframe (verbatim — scale-out-hor-left / slide-out-blurred-top,
 * both from Animista, both authored as something *leaving*), uncovering the
 * content underneath. Same scroll-trigger mechanics as `Reveal`/`AnimateIn`.
 */
export function CurtainReveal({
  variant,
  children,
  curtainClassName,
  className,
}: {
  variant: CurtainVariant;
  children: ReactNode;
  /** Defaults to a solid primary-colour bar. */
  curtainClassName?: string;
  className?: string;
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
    <div ref={ref} className={cn('relative overflow-hidden', className)}>
      {children}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0 z-20',
          shown && variant,
          curtainClassName ?? 'bg-primary',
        )}
      />
    </div>
  );
}
