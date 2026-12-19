'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';

export interface ScheduleSession {
  id: string;
  title: string;
  startsAt: string;
  durationMin: number;
  modality: 'video' | 'in-person';
}

interface Props {
  /** Sessions the mentor has put on the platform; omit to show only the programme's dates. */
  sessions?: ScheduleSession[];
  mentorName?: string;
  workspaceHref?: string;
  programme: {
    label: string;
    meetingTime: string;
    meetingRule: string;
    meetings: { date: string; note?: string }[];
  };
}

const dateOnly = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

/**
 * Everything on a participant's calendar in one place: the sessions their
 * mentor scheduled (shown in the reader's own time zone) and the programme's
 * monthly meetings, upcoming first.
 */
export function ScheduleCard({ sessions, mentorName, workspaceHref, programme }: Props) {
  // Times render in the reader's zone, which only the browser knows.
  const [zone, setZone] = useState<string | undefined>(undefined);
  useEffect(() => setZone(Intl.DateTimeFormat().resolvedOptions().timeZone), []);
  const when = (iso: string) =>
    new Date(iso).toLocaleString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: zone ?? 'UTC',
      timeZoneName: 'short',
    });

  const today = new Date().toISOString().slice(0, 10);
  const comingUp = programme.meetings.filter((m) => m.date >= today);

  return (
    <Card>
      <CardHeader size="sm" icon="calendar_month" title="Your schedule" />

      {sessions && (
        <div className="mb-5">
          <p className="mb-2 text-label-sm font-semibold uppercase tracking-wide text-on-surface-variant">
            Sessions with {mentorName ?? 'your mentor'}
          </p>
          {sessions.length ? (
            <ul className="flex flex-col divide-y divide-outline-variant/30">
              {sessions.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-label-md font-semibold text-on-surface">{s.title}</p>
                    <p className="text-label-sm text-on-surface-variant" suppressHydrationWarning>
                      {when(s.startsAt)} · {s.durationMin} min · {s.modality === 'video' ? 'Video' : 'In person'}
                    </p>
                  </div>
                  <Icon name={s.modality === 'video' ? 'videocam' : 'group'} size={18} className="shrink-0 text-on-surface-variant" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-label-md text-on-surface-variant">
              {mentorName ?? 'Your mentor'} hasn&rsquo;t scheduled a session yet. Each one appears here as soon as it&rsquo;s
              booked.
              {workspaceHref && (
                <>
                  {' '}
                  <Link href={workspaceHref} className="font-semibold text-primary hover:underline">
                    Open the workspace
                  </Link>
                </>
              )}
            </p>
          )}
        </div>
      )}

      <p className="mb-2 text-label-sm font-semibold uppercase tracking-wide text-on-surface-variant">
        Programme meetings · {programme.label}
      </p>
      <p className="mb-2 text-label-sm text-on-surface-variant">{programme.meetingRule}</p>
      {comingUp.length ? (
        <ul className="flex flex-col gap-1">
          {comingUp.map((m) => (
            <li key={m.date} className="flex flex-wrap gap-x-2 text-label-md text-on-surface">
              <span className="font-semibold">{dateOnly(m.date)}</span>
              <span className="text-on-surface-variant">{programme.meetingTime}</span>
              {m.note && <span className="text-on-surface-variant">· {m.note}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-label-md text-on-surface-variant">No programme meetings left this year.</p>
      )}
    </Card>
  );
}
