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
export function TeamMemberCard({ member }: { member: TeamMember }) {
  const [open, setOpen] = useState(false);

  return (
    <li className="lift flex h-full flex-col items-center rounded-3xl border border-outline-variant/30 bg-surface-container-lowest p-7 text-center transition-colors hover:border-primary/40 hover:shadow-ambient">
      <div className="group flex flex-col items-center">
        {member.photo ? (
          <Image
            src={member.photo}
            alt={member.name}
            width={160}
            height={160}
            className="h-20 w-20 rounded-full object-cover ring-2 ring-surface transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <Avatar
            name={member.name}
            id={member.name}
            size="2xl"
            className="transition-transform duration-300 group-hover:scale-105"
          />
        )}
        <p className="mt-4 text-label-lg font-bold text-primary">{member.name}</p>
        <p className="mt-1 text-label-sm text-on-surface-variant">{member.role}</p>
        {member.country && <p className="mt-0.5 text-label-sm text-outline">{member.country}</p>}
      </div>

      {member.bio || member.linkedin ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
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
      ) : (
        <div className="mt-5 h-[34px]" aria-hidden />
      )}

      {member.bio && (
        <div
          className={`grid w-full text-left transition-all duration-300 ease-in-out ${
            open ? 'mt-5 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden">
            <p className="whitespace-pre-line text-label-sm leading-relaxed text-on-surface-variant">
              {member.bio}
            </p>
          </div>
        </div>
      )}
    </li>
  );
}
