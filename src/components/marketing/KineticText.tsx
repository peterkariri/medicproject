'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

const NBSP = ' ';

/**
 * A label whose letters stagger in on their own, independent of `Reveal`'s
 * block-level fade. Has its own IntersectionObserver rather than relying on
 * an ancestor's — so it animates correctly whether it's the only thing in a
 * hero (visible on load) or buried in a block further down the page.
 */
export function KineticText({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(false);
  const chars = Array.from(text);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={ref} className={cn('block', className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {chars.map((ch, index) => (
          <span
            key={index}
            className={cn(
              'inline-block transition-all duration-300 ease-out',
              shown ? 'translate-y-0 opacity-100' : 'translate-y-1.5 opacity-0',
            )}
            style={{ transitionDelay: shown ? `${index * 24}ms` : '0ms' }}
          >
            {ch === ' ' ? NBSP : ch}
          </span>
        ))}
      </span>
    </span>
  );
}
