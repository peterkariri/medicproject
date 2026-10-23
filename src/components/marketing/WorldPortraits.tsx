'use client';

import Image from 'next/image';
import { useRef, type CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { coverWidth, PHOTOS, type Photo } from '@/lib/photos';
import { useInView, type ViewPosition } from './useInView';

/**
 * Health workers photographed in Europe, Asia, Africa and Latin America, set
 * along one arc like the threads on the homepage globe.
 *
 * Illustration, not a roll call: these are licensed photographs, so the row
 * carries no names or captions and is hidden from assistive tech — the
 * section's own text says what it shows.
 *
 * Wide screens get all seven on a dome; narrower ones get six in two rows of
 * three, each a shallow dome of its own. Every drop is a share of the frame's
 * own height, so the arc keeps its shape at any width, and the thread behind
 * it, drawn in the same units, runs through the middle of each frame. The row
 * rises into place from the centre outwards whenever it scrolls into view,
 * from whichever side it arrives, and each picture drifts gently inside its
 * frame where the browser supports view-driven animation.
 */

interface Portrait {
  photo: Photo;
  /** How far the frame sits below the top of the arc, as a share of its height. */
  drop: string;
  /** The same in the narrow two-row layout. */
  dropNarrow: string;
  /** Left out of the narrow layout, which has room for six. */
  wideOnly?: boolean;
  /**
   * A push-in for the full-length shots, so every face reads at roughly the
   * same size: scaled about the face itself, which keeps it where the crop put
   * it. Whole class strings, for Tailwind to find.
   */
  zoom?: string;
}

const PORTRAITS: Portrait[] = [
  { photo: PHOTOS.worldDoctorWeinstadt, drop: '42%', dropNarrow: '12%' },
  { photo: PHOTOS.worldDoctorGlasses, drop: '19%', dropNarrow: '0%' },
  { photo: PHOTOS.worldDoctorCorridor, drop: '5%', dropNarrow: '12%', zoom: 'scale-[1.25] origin-[53%_27%]' },
  { photo: PHOTOS.worldHealthOfficer, drop: '0%', dropNarrow: '12%', zoom: 'scale-[1.2] origin-[40%_32%]' },
  { photo: PHOTOS.worldNurseReading, drop: '5%', dropNarrow: '0%', wideOnly: true, zoom: 'scale-[1.3] origin-[58%_36%]' },
  { photo: PHOTOS.worldDoctorDesk, drop: '19%', dropNarrow: '0%' },
  { photo: PHOTOS.worldSeniorDoctor, drop: '42%', dropNarrow: '12%', zoom: 'scale-[1.35] origin-[52%_33%]' },
];

const CENTRE = (PORTRAITS.length - 1) / 2;

/**
 * At least 1.4 frame-widths, enough for the push-ins; more for a landscape
 * photo, which is cropped to the oval and drawn wider than it.
 */
function sizesFor(photo: Photo) {
  const k = Math.max(1.4, coverWidth(photo, 3 / 4));
  return `(min-width: 1024px) ${Math.round(13 * k)}vw, ${Math.round(30 * k)}vw`;
}

/** Hidden states sit on the side the row will arrive from, as in Reveal. */
const STATE: Record<ViewPosition, string> = {
  in: 'translate-y-0 opacity-100',
  below: 'translate-y-14 opacity-0',
  above: '-translate-y-14 opacity-0',
};

export function WorldPortraits({ className }: { className?: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const position = useInView(ref);

  return (
    <ul
      ref={ref}
      aria-hidden
      // The bottom padding makes room for the drops, which are transforms and
      // so take no space of their own; as a share of the width it tracks the
      // frames' size.
      className={cn(
        'relative mx-auto grid max-w-[540px] grid-cols-3 gap-3 pb-[6%] sm:gap-5 lg:max-w-none lg:grid-cols-7 lg:gap-6 lg:pb-[8%]',
        className,
      )}
    >
      {/* The thread, positioned on the first grid row so its box is exactly
          one frame tall and the row's full width. In those units (700 × 100)
          a frame's centre sits at 50 plus its drop, so the parabola peaks at
          the middle frame and passes the outer ones at 50 + 42. */}
      <li className="pointer-events-none absolute inset-0 hidden lg:col-[1/-1] lg:row-start-1 lg:block">
        <svg
          viewBox="0 0 700 100"
          preserveAspectRatio="none"
          fill="none"
          className={cn(
            'h-full w-full overflow-visible transition-opacity duration-[1200ms] motion-reduce:transition-none',
            position === 'in' ? 'opacity-100' : 'opacity-0',
          )}
        >
          <path
            d="M0 107.2 Q350 -7.2 700 107.2"
            stroke="rgb(var(--brand-blue))"
            strokeOpacity="0.6"
            strokeWidth="1.5"
            strokeDasharray="2 7"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </li>

      {PORTRAITS.map((p, index) => (
        <li
          key={p.photo.src}
          style={{ '--drop': p.dropNarrow, '--drop-wide': p.drop } as CSSProperties}
          className={cn(
            'translate-y-[var(--drop)] lg:translate-y-[var(--drop-wide)]',
            p.wideOnly && 'hidden lg:block',
          )}
        >
          <div
            style={position === 'in' ? { transitionDelay: `${Math.abs(index - CENTRE) * 110}ms` } : undefined}
            className={cn(
              'transition-[opacity,transform] duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
              STATE[position],
            )}
          >
            {/* An oval with a thin teal rim set off from it, like the hero's
                curve. `isolate` keeps Safari clipping the drifting picture to
                the ellipse. */}
            <div className="relative isolate aspect-[3/4] overflow-hidden rounded-[50%] bg-surface-container ring-1 ring-[rgb(var(--brand-blue)/0.5)] ring-offset-4 ring-offset-surface">
              <div className="photo-drift absolute inset-0">
                <Image
                  src={p.photo.src}
                  alt=""
                  fill
                  sizes={sizesFor(p.photo)}
                  className={cn('object-cover', p.photo.focal ?? 'object-center', p.zoom)}
                />
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
