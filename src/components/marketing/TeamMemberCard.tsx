'use client';

import { useEffect, useRef, useState } from 'react';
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
 * A team card that opens a centred profile modal on "Read more" — only shown
 * when a bio is actually available, so a member without one just gets the
 * compact card with the same photo-or-initials + LinkedIn treatment as before.
 */
export function TeamMemberCard({ member }: { member: TeamMember }) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    panelRef.current?.querySelector<HTMLElement>('button, [href]')?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = overflow;
      previouslyFocused.current?.focus();
    };
  }, [open]);

  return (
    <>
      <li className="lift group flex h-full flex-col items-center rounded-3xl border border-outline-variant/30 bg-surface-container-lowest p-7 text-center hover:border-primary/40 hover:shadow-ambient">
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

        {member.bio || member.linkedin ? (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {member.bio && (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-label-sm font-semibold text-on-primary transition-colors hover:bg-primary-container"
              >
                Read more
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
      </li>

      {open && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 animate-fade-in bg-inverse-surface/40 backdrop-blur-sm"
            onClick={() => setOpen(false)}
            aria-label="Close"
            tabIndex={-1}
          />
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={member.name}
            className="relative flex max-h-[85vh] w-full max-w-lg animate-fade-in flex-col overflow-hidden rounded-3xl border border-outline-variant/30 bg-surface shadow-ambient-lg"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute right-4 top-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface/90 text-on-surface-variant backdrop-blur transition-colors hover:bg-surface-container-high hover:text-primary"
            >
              <Icon name="close" size={18} />
            </button>

            <div className="custom-scrollbar overflow-y-auto p-8">
              <div className="flex flex-col items-center text-center">
                {member.photo ? (
                  <Image
                    src={member.photo}
                    alt={member.name}
                    width={200}
                    height={200}
                    className="h-28 w-28 rounded-full object-cover ring-4 ring-surface-container-low"
                  />
                ) : (
                  <Avatar name={member.name} id={member.name} size="2xl" />
                )}
                <h2 className="mt-4 font-display text-headline-sm font-bold text-primary">
                  {member.name}
                </h2>
                <p className="mt-1 text-label-md text-on-surface-variant">{member.role}</p>
                {member.country && (
                  <p className="mt-0.5 text-label-sm text-outline">{member.country}</p>
                )}
                {member.linkedin && (
                  <a
                    href={member.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-label-sm font-semibold text-primary hover:underline"
                  >
                    LinkedIn
                    <Icon name="open_in_new" size={14} />
                  </a>
                )}
              </div>
              {member.bio && (
                <p className="mt-6 whitespace-pre-line text-left text-body-md leading-relaxed text-on-surface-variant">
                  {member.bio}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
