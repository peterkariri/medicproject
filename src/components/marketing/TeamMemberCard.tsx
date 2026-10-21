'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';

export interface TeamMember {
  name: string;
  role: string;
  country: string;
  linkedin?: string;
  photo?: string;
  bio?: string;
}

/**
 * A team card whose "Read more" expands the bio in place — the card grows
 * and pushes the rest of the grid down, rather than popping a centred modal
 * over the page. `grid-template-rows: 0fr → 1fr` animates smoothly without
 * measuring the bio's height in JS, which a `max-height` transition can't do
 * for text of unknown length.
 */
/**
 * The site's own corner language, taken verbatim from the Women Mentoring
 * Women page. Alternating the two across the grid gives the row a rhythm a
 * column of identical rectangles does not.
 *
 * Both strings are written out in full because Tailwind's JIT scans source for
 * literal class names — it cannot see a value assembled at runtime.
 */
const LEAF_SHAPES = ['rounded-[3rem_1rem_3rem_1rem]', 'rounded-[1rem_3rem_1rem_3rem]'] as const;

export function TeamMemberCard({ member, index = 0 }: { member: TeamMember; index?: number }) {
  const [open, setOpen] = useState(false);
  const shape = LEAF_SHAPES[index % LEAF_SHAPES.length]!;

  return (
    <li
      className={`lift group flex h-full flex-col overflow-hidden border border-outline-variant/30 bg-surface-container-lowest text-center transition-colors hover:border-primary/40 hover:shadow-ambient ${shape}`}
    >
      {/* From sm up the photo is the card, not an avatar sitting on one — at
          that size the faces actually read. 3:4 is the portrait ratio these
          were shot at. On a phone a full-width 3:4 card stretched the smaller
          originals (one is 400px square) past their resolution, so there the
          photo sits beside the name instead, at a size every original fills. */}
      <div className="flex items-stretch sm:block">
        <div className="relative aspect-[3/4] w-[38%] shrink-0 overflow-hidden sm:w-full">
          {member.photo ? (
            <>
              <Image
                src={member.photo}
                alt={member.name}
                fill
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 40vw"
                /* `object-cover` centres on the image, not the face, so portraits
                   shot at different distances sit at different heights. Biasing
                   to the upper third puts every face at roughly eye level. */
                className="object-cover object-[50%_30%] transition-transform duration-500 group-hover:scale-105"
              />
              {/* These photos come from different cameras, rooms and times of day.
                  One tonal wash pulls that range together without touching the
                  originals. */}
              <div className="pointer-events-none absolute inset-0 bg-primary-container/15 mix-blend-multiply" />
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-surface-container-high">
              <Avatar name={member.name} id={member.name} size="3xl" />
            </div>
          )}

          {/* From sm up, name and role sit on the photo so the image keeps the
              full card width. The scrim is what makes them legible over any crop. */}
          <div className="absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-black/85 via-black/55 to-transparent px-4 pb-4 pt-10 text-left sm:block">
            <p className="text-label-lg font-bold leading-tight text-white">{member.name}</p>
            <p className="mt-1 text-label-sm leading-snug text-white/80">{member.role}</p>
            {member.country && <p className="mt-0.5 text-label-sm text-white/60">{member.country}</p>}
          </div>
        </div>
        {/* On a phone, beside the photo. */}
        <div className="flex min-w-0 flex-1 flex-col justify-center px-4 py-3 text-left sm:hidden">
          <p className="text-label-lg font-bold leading-tight text-primary">{member.name}</p>
          <p className="mt-1 text-label-sm leading-snug text-on-surface-variant">{member.role}</p>
          {member.country && <p className="mt-0.5 text-label-sm text-outline">{member.country}</p>}
        </div>
      </div>

      <div className="flex flex-1 flex-col px-5 pb-5 pt-4">
        {member.bio || member.linkedin ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {member.bio && (
              <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-label-sm font-semibold text-on-primary transition-colors hover:bg-primary-container"
              >
                {open ? 'Show less' : 'Read more'}
                <Icon
                  name="expand_more"
                  size={14}
                  className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
                />
              </button>
            )}
            {member.linkedin && (
              <a
                href={member.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-4 py-1.5 text-label-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary"
              >
                View profile
                <Icon name="open_in_new" size={14} />
              </a>
            )}
          </div>
        ) : null}

        {member.bio && (
          <div
            className={`grid w-full text-left transition-all duration-300 ease-in-out ${
              open ? 'mt-4 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="overflow-hidden">
              <p className="whitespace-pre-line text-label-sm leading-relaxed text-on-surface-variant">
                {member.bio}
              </p>
            </div>
          </div>
        )}
      </div>
    </li>
  );
}
