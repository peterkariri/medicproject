import Link from 'next/link';
import { Avatar, AvatarGroup } from '@/components/ui/Avatar';
import { LinkButton } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { AreaChart } from '@/components/ui/Charts';
import { Chip, HealthChip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { ProgressBar } from '@/components/ui/ProgressRing';
import { GoalQueue, type QueuedGoal } from './GoalQueue';
import { ScheduleCard } from './ScheduleCard';
import { COHORT } from '@/lib/calendar';
import {
  mentorHoursSeries,
  getMentorshipsForMentor,
  getPendingGoalsForMentor,
  getPerson,
  getPublications,
  getUpcomingMeetings,
} from '@/lib/db';
import { calendarParts, formatTime } from '@/lib/format';
import { computeHealth } from '@/lib/health';
import type { Person } from '@/lib/types';

/**
 * Mentor console — impact score, the pending-goal queue, the mentee roster with
 * clinical/research trajectories, upcoming sessions, YTD hours and research
 * collaborations.
 */
export function MentorDashboard({ user }: { user: Person }) {
  const mentorships = getMentorshipsForMentor(user.id);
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
  const impact = user.impactScore ?? 0;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Mentor Dashboard"
        description="Your SYPs, what they need from you next, and how each pairing is going."
        actions={
          <LinkButton href="/workspace" variant="outline">
            <Icon name="video_chat" size={18} />
            Meeting Workspace
          </LinkButton>
        }
      />

      <div className="stagger-in grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Impact score */}
        <Card className="relative overflow-hidden bg-primary text-on-primary lg:col-span-2">
          <div
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-on-primary/10 blur-3xl"
            aria-hidden
          />
          <div className="relative z-10 flex h-full flex-wrap items-center justify-between gap-6">
            <div className="max-w-md">
              <p className="text-label-md text-on-primary/70">
                Overall Impact Score
              </p>
              <p className="mt-2 text-body-md text-on-primary/80">
                Aggregated from session cadence, mentee goal completion and research output across
                your {mentorships.length} active pairing{mentorships.length === 1 ? '' : 's'}.
              </p>
            </div>
            <div className="flex items-end gap-4">
              <span className="text-display-lg leading-none text-on-primary">{impact}</span>
              <span className="mb-2 inline-flex items-center gap-1 rounded-md bg-on-primary/10 px-2 py-1 text-label-sm text-on-primary">
                <Icon name="trending_up" size={14} />
                {user.mentorshipHoursYtd ?? 0}h contributed YTD
              </span>
            </div>
          </div>
        </Card>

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

      {/* Mentee roster */}
      <Card>
        <CardHeader
          title="Active Mentee Roster"
          subtitle={`${roster.length} active mentorship${roster.length === 1 ? '' : 's'}`}
          action={
            <Link
              href="/matching"
              className="flex items-center gap-1 text-label-sm text-on-surface-variant transition-colors hover:text-primary"
            >
              View Detailed Records
              <Icon name="arrow_forward" size={16} />
            </Link>
          }
        />
        {roster.length === 0 ? (
          <EmptyState
            icon="group"
            title="No active mentees"
            description="Approved matches appear here with their clinical and research trajectories."
          />
        ) : (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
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
                        {mentee?.specialty} · {mentee?.stage}
                      </p>
                    </div>
                  </div>
                  <HealthChip band={health.band} label={`${health.label} ${health.score}`} />
                </div>

                <TrajectoryBar label="Clinical Health" value={mentorship.clinicalHealth} tone="primary" />
                <TrajectoryBar
                  label="Research Progress"
                  value={mentorship.researchProgress}
                  tone="secondary"
                />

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
                  Open workspace
                </LinkButton>
              </li>
            ))}
          </ul>
        )}
      </Card>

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
                      <span className="text-[10px] text-on-surface-variant">
                        {month}
                      </span>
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
                <li key={pub.id} className="rounded-2xl border border-outline-variant/20 bg-surface p-4">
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
          meetings: COHORT.meetings.map((m) => ({ date: m.date, ...(m.note ? { note: m.note } : {}) })),
        }}
      />
    </div>
  );
}

function TrajectoryBar({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'primary' | 'secondary';
}) {
  return (
    <div className="mb-3 last:mb-0">
      <div className="mb-1 flex justify-between text-label-sm">
        <span className="font-normal text-on-surface-variant">{label}</span>
        <span className="font-semibold text-primary">{value}/100</span>
      </div>
      <ProgressBar
        value={value}
        barClassName={tone === 'primary' ? 'bg-primary' : 'bg-secondary'}
        label={label}
      />
    </div>
  );
}
