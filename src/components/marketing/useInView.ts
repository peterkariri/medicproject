'use client';

import { useEffect, useState, type RefObject } from 'react';

/**
 * True from the first time the element scrolls into view, and for good.
 *
 * An entrance animation must never be the reason content stays invisible, so
 * three things can trigger it: the element already being on screen at mount,
 * an IntersectionObserver, and a passive scroll/resize listener as a backstop
 * for environments where observer callbacks don't fire (hidden or throttled
 * tabs). The two delayed checks cover deep links to an anchor, where the
 * browser scrolls after mount without necessarily emitting a scroll event.
 *
 * Reduced motion, or a viewport that can't be measured (hidden tab, print,
 * embedded frame), skips straight to shown.
 */
export function useInView(ref: RefObject<HTMLElement | null>): boolean {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.innerHeight === 0) {
      setShown(true);
      return;
    }

    let done = false;
    const reveal = () => {
      if (done) return;
      done = true;
      setShown(true);
      observer?.disconnect();
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };

    const check = () => {
      const { top, bottom } = node.getBoundingClientRect();
      if (top < window.innerHeight - 60 && bottom > 0) reveal();
    };

    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && reveal(), {
            threshold: 0.15,
            rootMargin: '0px 0px -60px 0px',
          });

    observer?.observe(node);
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check, { passive: true });
    const frame = requestAnimationFrame(check);
    const timers = [window.setTimeout(check, 300), window.setTimeout(check, 900)];

    return () => {
      cancelAnimationFrame(frame);
      timers.forEach(window.clearTimeout);
      observer?.disconnect();
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [ref]);

  return shown;
}
