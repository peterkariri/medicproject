'use client';

import { useEffect, useState, type RefObject } from 'react';

/** Where an element is relative to the viewport. */
export type ViewPosition = 'in' | 'above' | 'below';

/**
 * One scroll listener for every animated element on the page, as a backstop
 * to the observers: in throttled or occluded tabs IntersectionObserver and
 * requestAnimationFrame can both go quiet while timers still run, and an
 * entrance must never be what keeps content invisible. Throttled with a
 * timer (not a frame, for the same reason) to one pass per 80ms.
 */
const measures = new Set<() => void>();
let queued = false;
const measureAll = () => {
  queued = false;
  measures.forEach((m) => m());
};
const onScroll = () => {
  if (queued) return;
  queued = true;
  window.setTimeout(measureAll, 80);
};
function track(measure: () => void) {
  if (measures.size === 0) {
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
  }
  measures.add(measure);
  return () => {
    measures.delete(measure);
    if (measures.size === 0) {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    }
  };
}

/**
 * Tracks whether an element has come on screen yet. Once it has, it stays
 * 'in' for good: an entrance plays once and content never hides again —
 * replaying on every pass left sections blank while people scrolled, worst
 * on phones, where a flick crosses several of them at once. It counts as
 * arrived as soon as its top edge is on screen.
 *
 * Two observers give it hysteresis. An element counts as arrived once it is
 * 8% of the viewport inside the bottom edge, but only as gone once it is
 * entirely off screen — so it can't flicker while it sits on the boundary.
 *
 * It must never be the reason content stays invisible: besides the
 * observers there is the shared scroll backstop above, a measurement on the
 * next frame and after 300ms and 900ms (deep links to an anchor scroll after
 * mount without a scroll event), and another whenever the tab becomes
 * visible. Reduced motion, or a viewport that can't be measured, means 'in'
 * from the start, and nothing ever hides.
 */
export function useInView(ref: RefObject<HTMLElement | null>): ViewPosition {
  const [position, setPosition] = useState<ViewPosition>('below');

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.innerHeight === 0) {
      setPosition('in');
      return;
    }

    const measure = () => {
      const { top, bottom } = node.getBoundingClientRect();
      const vh = window.innerHeight;
      setPosition((current) => {
        if (current === 'in') return 'in';
        if (top < vh && bottom > 0) return 'in';
        if (bottom <= 0) return 'above';
        if (top >= vh) return 'below';
        return current; // in the band between "arrived" and "gone": hold
      });
    };

    const untrack = track(measure);
    const arrive = typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setPosition('in'), {
          rootMargin: '0px',
        });
    const leave = typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver((entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) {
              const side = e.boundingClientRect.top < 0 ? 'above' : 'below';
              setPosition((current) => (current === 'in' ? 'in' : side));
            }
          }
        });
    arrive?.observe(node);
    leave?.observe(node);

    const onVisible = () => document.visibilityState === 'visible' && measure();
    document.addEventListener('visibilitychange', onVisible);
    const frame = requestAnimationFrame(measure);
    const timers = [window.setTimeout(measure, 300), window.setTimeout(measure, 900)];

    return () => {
      cancelAnimationFrame(frame);
      timers.forEach(window.clearTimeout);
      arrive?.disconnect();
      leave?.disconnect();
      document.removeEventListener('visibilitychange', onVisible);
      untrack();
    };
  }, [ref]);

  return position;
}
