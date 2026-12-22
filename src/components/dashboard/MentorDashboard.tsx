import Link from 'next/link';
import { Avatar, AvatarGroup } from '@/components/ui/Avatar';
import { LinkButton } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { AreaChart } from '@/components/ui/Charts';
import { Chip, HealthChip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { GoalQueue, type QueuedGoal } from './GoalQueue';
import { ScheduleCard } from './ScheduleCard';
import { COHORT } from '@/lib/calendar';
import {
  mentorHoursSeries,
  getCurrentMentorshipsForMentor,
  getPendingGoalsForMentor,
  getPerson,
  getPublications,
  getUpcomingMeetings,
} from '@/lib/db';
import { calendarParts, formatDateTime, formatTime } from '@/lib/format';
import { categoryOf } from '@/lib/categories';
import { computeHealth } from '@/lib/health';
import type { Person } from '@/lib/types';

/**
 * Mentor console — impact score, the pending-goal queue, the mentee roster with
 * clinical/research trajectories, upcoming sessions, YTD hours and research
 * collaborations.
 */
export function MentorDashboard({ user }: { user: Person }) {
  // This year's SYPs only: last year's pairings stay on record but aren't listed.
  const mentorships = getCurrentMentorshipsForMentor(user.id);
  const roster = mentorships.map((m) => ({
    mentorship: m,
    mentee: getPerson(m.menteeId),
    health: computeHealth(m),
  }));

  const goals: QueuedGoal[] = getPendingGoalsForMentor(user.id).map((g) => ({
    ...g,
    menteeName: getPerson(g.menteeId)?.name ?? 'Unknown mentee',
  }));

  const meetings = getUpcomingMeetings(
    mentorships.map((m) => m.id),
    4,
  );
  const publications = getPublications(user.id).slice(0, 3);
  const allUpcoming = getUpcomingMeetings(
    mentorships.map((m) => m.id),
    100,
  );
  const nextFor = (id: string) => allUpcoming.find((m) => m.mentorshipId === id);
  const unbooked = roster.filter((r) => !nextFor(r.mentorship.id));
  const sessionsHeld = mentorships.reduce((sum, m) => sum + m.sessionsCompleted, 0);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Mentor Dashboard"
        description="Your SYPs, the sessions you have booked with them, and what they need from you next."
        actions={
          <LinkButton href="/workspace" variant="outline">
            <Icon name="video_chat" size={18} />
            Meeting Workspace
          </LinkButton>
        }
      />

      <div className="stagger-in grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          {/* This year at a glance: real counts, not a derived score */}
          <Card className="relative overflow-hidden bg-primary text-on-primary">
            <div className="relative z-10 flex h-full flex-col justify-between gap-6">
              <div>
                <p className="text-label-md text-on-primary/70">{COHORT.label} mentorship</p>
                <p className="mt-1 text-body-md text-on-primary/80">
                  {roster.length === 0
                    ? 'You have not been matched with an SYP yet. We will email you as soon as you are.'
                    : unbooked.length > 0
                      ? `Book a session with ${unbooked.map((r) => r.mentee?.name ?? 'your SYP').join(', ')}: nothing is on the calendar yet.`
                      : 'Every SYP has a session booked. Thank you.'}
                </p>
              </div>
              <dl className="grid grid-cols-3 gap-4">
                {[
                  {
                    label: roster.length === 1 ? 'SYP' : 'SYPs',
                    value: roster.length,
                  },
                  { label: 'Sessions booked', value: allUpcoming.length },
                  { label: 'Sessions held', value: sessionsHeld },
                ].map((s) => (
                  <div key={s.label} className="flex flex-col-reverse">
                    <dt className="text-label-sm text-on-primary/70">{s.label}</dt>
                    <dd className="text-display-lg leading-none text-on-primary">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Card>

          {/* Mentee roster */}
          <Card>
            <CardHeader
              title="Your SYPs"
              subtitle={`${roster.length} active mentorship${roster.length === 1 ? '' : 's'}`}
              action={
                <Link
                  href="/workspace"
                  className="flex items-center gap-1 text-label-sm text-on-surface-variant transition-colors hover:text-primary"
                >
                  All workspaces
                  <Icon name="arrow_forward" size={16} />
                </Link>
              }
            />
            {roster.length === 0 ? (
              <EmptyState
                icon="group"
                title="No SYPs yet"
                description="When you are matched, each SYP appears here with their contact details and a workspace for your sessions."
              />
            ) : (
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
                {roster.map(({ mentorship, mentee, health }) => (
                  <li
                    key={mentorship.id}
                    className="rounded-2xl border border-outline-variant/20 bg-surface p-5"
                  >
                    <div className="mb-4 flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={mentee?.name ?? '—'} id={mentee?.id} />
                        <div className="min-w-0">
                          <p className="truncate text-label-md font-semibold text-primary">
                            {mentee?.name ?? 'Unknown mentee'}
                          </p>
                          <p className="truncate text-label-sm font-normal text-on-surface-variant">
                            {[mentee?.specialty, mentee?.stage].filter(Boolean).join(' · ') ||
                              (mentee && categoryOf(mentee) === 'wmw' ? 'WMW SYP' : 'SYP')}
                          </p>
                        </div>
                      </div>
                      <HealthChip band={health.band} label={`${health.label} ${health.score}`} />
                    </div>

                    {mentee?.email.includes('@') && (
                      <a
                        href={`mailto:${mentee.email}`}
                        className="mb-2 block truncate text-label-sm text-primary hover:underline"
                      >
                        {mentee.email}
                      </a>
                    )}
                    <p className="mb-3 flex items-center gap-1.5 text-label-sm font-normal text-on-surface-variant">
                      <Icon name="event" size={14} />
                      {nextFor(mentorship.id) ? (
                        <span suppressHydrationWarning>
                          Next: {formatDateTime(nextFor(mentorship.id)!.startsAt)}
                        </span>
                      ) : (
                        <span className="text-error">No session booked</span>
                      )}
                      <span className="ml-auto">
                        {mentorship.sessionsCompleted}/{mentorship.sessionsPlanned} held
                      </span>
                    </p>

                    {health.band === 'at-risk' && (
                      <p className="mt-3 flex items-center gap-1.5 text-label-sm text-error">
                        <Icon name="priority_high" size={16} />
                        Intervention suggested
                      </p>
                    )}

                    <LinkButton
                      href={`/workspace/${mentorship.id}`}
                      size="sm"
                      variant="outline"
                      fullWidth
                      className="mt-4"
                    >
                      {nextFor(mentorship.id) ? 'Open workspace' : 'Book a session'}
                    </LinkButton>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {/* Pending goals */}
        <Card>
          <CardHeader
            size="sm"
            icon="assignment_late"
            title="Pending Goals"
            subtitle={`${goals.length} awaiting review`}
          />
          <GoalQueue goals={goals} />
        </Card>
      </div>

      <div className="stagger-in grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Upcoming sessions */}
        <Card>
          <CardHeader size="sm" icon="event" title="Upcoming Sessions" />
          {meetings.length === 0 ? (
            <EmptyState icon="event_busy" title="No sessions scheduled" />
          ) : (
            <ul className="flex flex-col gap-3">
              {meetings.map((meeting) => {
                const { month, day } = calendarParts(meeting.startsAt);
                const pair = mentorships.find((m) => m.id === meeting.mentorshipId);
                const mentee = pair ? getPerson(pair.menteeId) : undefined;
                return (
                  <li key={meeting.id} className="flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-surface-container-high">
                      <span className="text-[10px] text-on-surface-variant">{month}</span>
                      <span className="text-body-md font-semibold leading-none text-primary">
                        {day}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-label-md font-semibold text-primary">
                        {meeting.title}
                      </p>
                      <p className="flex items-center gap-1 text-label-sm font-normal text-on-surface-variant">
                        <Icon name="schedule" size={14} />
                        <span suppressHydrationWarning>{formatTime(meeting.startsAt)}</span>
                        {mentee && ` · ${mentee.name}`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <LinkButton href="/workspace" variant="outline" fullWidth size="sm" className="mt-5">
            <Icon name="calendar_month" size={16} />
            Open Full Calendar
          </LinkButton>
        </Card>

        {/* Hours contributed */}
        <Card>
          <CardHeader
            size="sm"
            icon="timer"
            title="Mentorship Hours"
            subtitle="Hours in session, rolling six months"
          />
          <AreaChart
            data={mentorHoursSeries(user.id)}
            ariaLabel="Mentorship hours contributed, rolling six months"
            valueFormatter={(v) => `${v}h`}
            height={170}
          />
        </Card>

        {/* Research collaborations */}
        <Card>
          <CardHeader size="sm" icon="science" title="Research Collaborations" />
          {publications.length === 0 ? (
            <EmptyState icon="menu_book" title="No collaborations yet" />
          ) : (
            <ul className="flex flex-col gap-4">
              {publications.map((pub) => (
                <li
                  key={pub.id}
                  className="rounded-2xl border border-outline-variant/20 bg-surface p-4"
                >
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <p className="text-label-md font-semibold text-primary">{pub.title}</p>
                    <Chip tone={pub.status === 'published' ? 'success' : 'info'} uppercase>
                      {pub.status === 'published' ? 'Published' : 'In review'}
                    </Chip>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-label-sm font-normal text-on-surface-variant">
                    <span className="flex items-center gap-1">
                      <Icon name="menu_book" size={14} />
                      {pub.journal}
                    </span>
                    <span className="flex items-center gap-1">
                      <Icon name="calendar_today" size={14} />
                      {pub.date}
                    </span>
                    {pub.fundingLabel && (
                      <span className="flex items-center gap-1">
                        <Icon name="request_quote" size={14} />
                        {pub.fundingLabel}
                      </span>
                    )}
                  </div>
                  {pub.coAuthorIds.length > 0 && (
                    <div className="mt-3">
                      <AvatarGroup
                        people={pub.coAuthorIds
                          .map((id) => getPerson(id))
                          .filter((p): p is Person => Boolean(p))
                          .map((p) => ({ id: p.id, name: p.name }))}
                        size="xs"
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* The programme's own meetings — the mentor's sessions are in Upcoming Sessions above */}
      <ScheduleCard
        programme={{
          label: COHORT.label,
          meetingTime: COHORT.meetingTime,
          meetingRule: COHORT.meetingRule,
          meetings: COHORT.meetings.map((m) => ({
            date: m.date,
            ...(m.note ? { note: m.note } : {}),
          })),
        }}
      />
    </div>
  );
}
