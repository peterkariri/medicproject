'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * A magnetic cursor: a small dot tracks the pointer exactly, and a ring
 * trails behind it with easing, growing over anything clickable. Desktop
 * pointer devices only — a touch device has no cursor to follow, and
 * `prefers-reduced-motion` turns this off entirely rather than replacing it
 * with something calmer, since it is pure decoration with no information of
 * its own.
 */
export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!canHover || reduced) return;

    setEnabled(true);

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let raf = 0;
    let started = false;

    const onMove = (event: MouseEvent) => {
      mouseX = event.clientX;
      mouseY = event.clientY;
      if (!started) {
        started = true;
        ringX = mouseX;
        ringY = mouseY;
      }
      dotRef.current?.style.setProperty(
        'transform',
        `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`,
      );
    };

    const onOver = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const interactive = Boolean(target?.closest('a, button, [role="button"], input, textarea, select'));
      const ring = ringRef.current;
      if (!ring) return;
      ring.style.setProperty('--cursor-scale', interactive ? '2.1' : '1');
      ring.classList.toggle('bg-primary/10', interactive);
      ring.classList.toggle('border-primary', interactive);
    };

    const tick = () => {
      ringX += (mouseX - ringX) * 0.16;
      ringY += (mouseY - ringY) * 0.16;
      ringRef.current?.style.setProperty(
        'transform',
        `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) scale(var(--cursor-scale, 1))`,
      );
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mouseover', onOver, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseover', onOver);
    };
  }, []);

  if (!enabled) return null;

  return (
    <>
      <div
        ref={dotRef}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[200] h-1.5 w-1.5 rounded-full bg-primary"
      />
      <div
        ref={ringRef}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[200] h-8 w-8 rounded-full border border-primary/40 transition-[background-color,border-color] duration-200 ease-out"
        style={{ transform: 'translate3d(-100px, -100px, 0) translate(-50%, -50%)' }}
      />
    </>
  );
}
