import Image from 'next/image';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { coverWidth, type Photo } from '@/lib/photos';
import { Reveal } from './Reveal';

/**
 * The opening of every inner page: the title on a clean ground, and beside it
 * either a photograph inside the homepage's curve or a visual of the page's
 * own (the team's faces, the FAQ's question box).
 *
 * Replaces a stock photo stretched behind the title. That cropped landscape
 * pictures to a sliver on phones — a third of the frame on /about — upscaled
 * them past their resolution, and put the heading over faces and arms. Here
 * the photo never sits under text, and its frame takes the photo's own shape:
 * on wide screens a tall panel bleeding off the right edge, its left side
 * curved like the hero's; on phones a dome-topped band below the text.
 */
export function PageHero({
  title,
  intro,
  photo,
  aside,
  children,
}: {
  title: ReactNode;
  intro: ReactNode;
  /** A photograph for the curved panel. */
  photo?: Photo;
  /** Or a visual of the page's own, in the right-hand column. */
  aside?: ReactNode;
  /** Anything that belongs under the intro (a figure, a link). */
  children?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden border-b border-outline-variant/30 bg-surface">
      <div
        className={cn(
          'mx-auto grid max-w-content gap-10 px-gutter pt-14 md:px-container-margin lg:min-h-[500px] lg:items-center lg:gap-12',
          photo ? 'lg:grid-cols-[1fr_minmax(0,0.9fr)]' : 'lg:grid-cols-[1.05fr_minmax(0,1fr)]',
          aside ? 'pb-14 lg:py-16' : 'pb-0 lg:py-20',
        )}
      >
        <Reveal className="relative z-10">
          <h1 className="max-w-2xl font-display text-[36px] font-bold leading-[1.08] tracking-[-0.02em] text-primary md:text-[50px]">
            {title}
          </h1>
          <div className="mt-5 max-w-xl text-body-lg leading-relaxed text-on-surface-variant">{intro}</div>
          {children}
        </Reveal>

        {aside && <div className="relative">{aside}</div>}
      </div>

      {photo && <CurvedPhoto photo={photo} />}
    </section>
  );
}

function CurvedPhoto({ photo }: { photo: Photo }) {
  // Two layers with the same curve, the back one a hair larger and teal:
  // what shows between them is a thin rim tracing the edge.
  const frame =
    'relative -mx-gutter h-[min(72vw,360px)] md:mx-0 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[44%]';
  // The panel is roughly 1.08:1 on wide screens and 1.39:1 on phones, so a
  // landscape photo is drawn wider than either and needs more pixels.
  const sizes = `(min-width: 1024px) ${Math.round(44 * coverWidth(photo, 1.08))}vw, ${Math.round(100 * coverWidth(photo, 1.39))}vw`;
  return (
    <div aria-hidden={!photo.alt} className={cn(frame, 'mt-10 lg:mt-0')}>
      <div className="absolute inset-0 bg-[rgb(var(--brand-blue)/0.55)] [clip-path:ellipse(86%_101%_at_50%_100%)] lg:[clip-path:ellipse(100.4%_90.4%_at_100%_50%)]" />
      <div className="absolute inset-0 overflow-hidden [clip-path:ellipse(85%_100%_at_50%_100%)] lg:[clip-path:ellipse(100%_90%_at_100%_50%)]">
        <div className="hero-drift absolute inset-0">
          <Image
            src={photo.src}
            alt={photo.alt}
            fill
            priority
            sizes={sizes}
            className={cn('object-cover', photo.focal ?? 'object-center')}
          />
        </div>
      </div>
    </div>
  );
}
