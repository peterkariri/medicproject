'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { countdown, formatDateTime } from '@/lib/format';

/**
 * Next-session card with a live countdown.
 *
 * The timer only starts after mount, so the server and client render the same
 * markup on first paint and hydration stays clean.
 */
export function NextSessionCard({
  title,
  withWhom,
  startsAt,
  workspaceHref,
  calendarHref,
  googleCalendarHref,
  joinUrl,
  joinLabel,
}: {
  title: string;
  withWhom: string;
  startsAt: string;
  workspaceHref: string;
  /** `.ics` download for Apple Calendar, Outlook and the rest. */
  calendarHref?: string;
  /** Google Calendar event-template link. */
  googleCalendarHref?: string;
  /** External conferencing link, already host-validated on the server. */
  joinUrl?: string | null;
  joinLabel?: string | null;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const remaining = countdown(startsAt, now ?? new Date(startsAt).getTime());
  const started = now !== null && remaining.days === 0 && remaining.hours === 0 && remaining.minutes === 0;

  return (
    <div className="surface-1 relative flex flex-col justify-between overflow-hidden rounded-3xl p-6 shadow-sm transition-shadow hover:shadow-md">
      <div
        className="pointer-events-none absolute -bottom-10 -right-10 h-32 w-32 rounded-full bg-primary-fixed/30 blur-2xl"
        aria-hidden
      />
      <div className="relative z-10">
        <div className="mb-4 flex items-start justify-between gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
            <Icon name="event" />
          </span>
          <Chip>Next Session</Chip>
        </div>
        <h4 className="mb-1 text-body-lg font-semibold text-primary">{title}</h4>
        <p className="mb-6 text-label-md text-on-surface-variant">With {withWhom}</p>
      </div>

      <div className="relative z-10 rounded-2xl border border-outline-variant/20 bg-surface p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-label-sm uppercase tracking-wider text-on-surface-variant">
            Countdown
          </span>
          <Icon name="schedule" size={16} className="text-outline-variant" />
        </div>

        {started ? (
          <p className="text-headline-md font-bold text-secondary">Starting now</p>
        ) : (
          <div className="flex gap-2 text-headline-md font-bold tracking-tight text-primary">
            <span>
              {String(remaining.days).padStart(2, '0')}
              <span className="-mt-1 block text-label-sm font-normal text-on-surface-variant">
                Days
              </span>
            </span>
            <span className="text-outline-variant/50">:</span>
            <span>
              {String(remaining.hours).padStart(2, '0')}
              <span className="-mt-1 block text-label-sm font-normal text-on-surface-variant">
                Hrs
              </span>
            </span>
            <span className="text-outline-variant/50">:</span>
            <span>
              {String(remaining.minutes).padStart(2, '0')}
              <span className="-mt-1 block text-label-sm font-normal text-on-surface-variant">
                Min
              </span>
            </span>
          </div>
        )}

        <p className="mt-2 text-label-sm text-on-surface-variant" suppressHydrationWarning>
          {formatDateTime(startsAt)}
        </p>

        {joinUrl && joinLabel ? (
          <a
            href={joinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2 text-label-sm font-medium text-on-primary shadow-sm transition-all duration-200 hover:-translate-y-px hover:bg-primary/90 hover:shadow-md"
          >
            <Icon name="videocam" size={16} />
            Join {joinLabel}
          </a>
        ) : (
          <Link
            href={workspaceHref}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-outline-variant/20 bg-surface-container-low py-2 text-label-sm font-medium text-primary transition-all duration-200 hover:-translate-y-px hover:bg-surface-container-high"
          >
            <Icon name="video_call" size={16} />
            Join Workspace
          </Link>
        )}

        {(googleCalendarHref || calendarHref) && (
          <div className="mt-2 flex gap-2">
            {googleCalendarHref && (
              <a
                href={googleCalendarHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-label-sm text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary"
              >
                <Icon name="calendar_month" size={14} />
                Google Calendar
              </a>
            )}
            {calendarHref && (
              <a
                href={calendarHref}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-label-sm text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary"
              >
                <Icon name="download" size={14} />
                .ics invite
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
