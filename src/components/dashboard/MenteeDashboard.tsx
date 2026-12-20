import Link from 'next/link';
import { Avatar } from '@/components/ui/Avatar';
import { LinkButton } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { ProgressBar, ProgressRing } from '@/components/ui/ProgressRing';
import { InsightCard } from './InsightCard';
import { NextSessionCard } from './NextSessionCard';
import { ScheduleCard } from './ScheduleCard';
import { COHORT } from '@/lib/calendar';
import {
  eventFromMeeting,
  googleCalendarUrl,
  joinProvider,
  safeJoinUrl,
} from '@/lib/meeting-links';
import {
  getCompetencies,
  getGoalsForMentee,
  getInsights,
  getMilestones,
  getPerson,
  getPrimaryMentorship,
  getUpcomingMeetings,
} from '@/lib/db';
import { computeHealth } from '@/lib/health';
import { firstName } from '@/lib/format';
import type { Person } from '@/lib/types';

const STREAK_TIER = 15;

/**
 * Mentee console — the "career intelligence overview" from the mockup: health
 * ring, next session countdown, roadmap preview, competency tiles, one AI
 * insight and the engagement streak.
 */
export function MenteeDashboard({ user }: { user: Person }) {
  const mentorship = getPrimaryMentorship(user.id);
  const mentor = mentorship ? getPerson(mentorship.mentorId) : undefined;
  const health = mentorship ? computeHealth(mentorship) : null;

  const nextMeeting = mentorship ? getUpcomingMeetings([mentorship.id], 1)[0] : undefined;
  const milestones = getMilestones(user.id);
  const current = milestones.find((m) => m.status === 'current');
  const completed = milestones.filter((m) => m.status === 'completed');
  const upcoming = milestones.find((m) => m.status === 'upcoming');
  const competencies = getCompetencies(user.id).slice(0, 2);
  const insight = getInsights('mentee')[0];
  const pendingGoals = getGoalsForMentee(user.id).filter((g) => g.status === 'pending');

  const sessions = mentorship?.sessionsCompleted ?? 0;
  const toNextTier = Math.max(0, STREAK_TIER - sessions);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={`Welcome, ${firstName(user.name)}`}
        description={
          mentor
            ? `Your ${COHORT.label} mentor is ${mentor.name}. Your sessions and programme dates are below.`
            : `You are in the ${COHORT.label} programme. Your mentor will appear here once you are matched.`
        }
        actions={
          <LinkButton href="/roadmap" variant="outline">
            <Icon name="route" size={18} />
            Career Roadmap
          </LinkButton>
        }
      />

      <div className="stagger-in grid grid-cols-1 gap-6 md:grid-cols-2 2xl:grid-cols-3">
        {/* Mentorship health + mentor identity */}
        <Card className="flex flex-col justify-between gap-6">
          {health && mentor && mentorship ? (
            <>
              <div className="flex items-center gap-5">
                <ProgressRing
                  value={health.score}
                  size={96}
                  strokeWidth={8}
                  label={`Mentorship health ${health.score} out of 100`}
                >
                  <span className="text-headline-md text-primary">{health.score}%</span>
                </ProgressRing>
                <div className="min-w-0">
                  <div className="mb-2 flex items-center gap-2 text-secondary">
                    <Icon name="favorite" size={18} filled />
                    <span className="text-label-md font-semibold">
                      Mentorship Health: {health.label}
                    </span>
                  </div>
                  <p className="text-label-sm font-normal text-on-surface-variant">
                    {health.factors[0]?.detail}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-outline-variant/20 bg-surface p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={mentor.name} id={mentor.id} size="lg" ring />
                  <div className="min-w-0">
                    <p className="truncate text-body-md font-semibold text-primary">
                      {mentor.name}
                    </p>
                    {/* Role and specialty together overflow one line in this
                        column, and "Senior Cardiologist · Card…" tells the
                        reader nothing. Let it use a second line. */}
                    <p className="line-clamp-2 text-label-sm font-normal text-on-surface-variant">
                      {mentor.title} · {mentor.specialty}
                    </p>
                    {mentor.email.includes('@') && (
                      <a
                        href={`mailto:${mentor.email}`}
                        className="block truncate text-label-sm text-primary hover:underline"
                      >
                        {mentor.email}
                      </a>
                    )}
                  </div>
                </div>
                <div className="mt-4 flex gap-2">
                  <LinkButton
                    href={`/messages/${mentorship.id}`}
                    size="sm"
                    variant="secondary"
                    className="flex-1"
                  >
                    Message
                  </LinkButton>
                  <LinkButton
                    href={`/people/${mentor.id}`}
                    size="sm"
                    variant="outline"
                    className="flex-1"
                  >
                    View Profile
                  </LinkButton>
                </div>
              </div>
            </>
          ) : (
            <EmptyState
              icon="diversity_3"
              title="Not matched yet"
              description="Your programme coordinator matches every SYP with a mentor. We will email you, and your mentor will appear here, as soon as you are matched."
            />
          )}
        </Card>

        {/* Next session */}
        {nextMeeting && mentorship ? (
          <NextSessionCard
            title={nextMeeting.title}
            withWhom={mentor?.name ?? 'your mentor'}
            startsAt={nextMeeting.startsAt}
            workspaceHref={`/workspace/${mentorship.id}`}
            googleCalendarHref={googleCalendarUrl(
              eventFromMeeting(nextMeeting, { description: mentorship.track }),
            )}
            calendarHref={`/api/meetings/${nextMeeting.id}/calendar`}
            joinUrl={safeJoinUrl(nextMeeting.joinUrl)}
            joinLabel={joinProvider(nextMeeting.joinUrl)}
          />
        ) : (
          <Card className="flex items-center">
            <EmptyState
              icon="event_busy"
              title="Nothing scheduled"
              description={
                mentorship
                  ? 'Your mentor has not booked a session yet. You can also book one in your workspace.'
                  : 'Your sessions will appear here with a live countdown once you have a mentor.'
              }
              action={
                mentorship ? (
                  <LinkButton href={`/workspace/${mentorship.id}`}>Open workspace</LinkButton>
                ) : undefined
              }
            />
          </Card>
        )}

        {/* Roadmap preview */}
        <Card className="md:col-span-2 2xl:col-span-1">
          <CardHeader
            size="sm"
            icon="route"
            title="Career Roadmap"
            action={
              <Link
                href="/roadmap"
                className="whitespace-nowrap text-label-sm text-on-surface-variant transition-colors hover:text-primary"
              >
                Full timeline
              </Link>
            }
          />
          {milestones.length === 0 && (
            <EmptyState
              icon="route"
              title="No milestones yet"
              description="Agree your goals for the year with your mentor, then add them to your roadmap."
            />
          )}
          <ol className="flex flex-col gap-4">
            {completed.length > 0 && (
              <MilestoneRow
                icon="check"
                tone="done"
                title={completed[completed.length - 1]!.title}
                meta="Completed"
              />
            )}
            {current && (
              <li>
                <div className="rounded-2xl border border-primary/15 bg-primary-fixed/20 p-4">
                  <p className="text-label-sm text-on-surface-variant">Next Milestone</p>
                  <p className="mt-1 text-body-md font-semibold text-primary">{current.title}</p>
                  <p className="mb-3 text-label-sm font-normal text-on-surface-variant">
                    {current.dueLabel}
                  </p>
                  <ProgressBar
                    value={current.progress}
                    barClassName="bg-primary"
                    label={`${current.title} progress`}
                  />
                </div>
              </li>
            )}
            {upcoming && (
              <MilestoneRow
                icon="lock"
                tone="upcoming"
                title={upcoming.title}
                meta={upcoming.period}
              />
            )}
          </ol>
        </Card>
      </div>

      {/* The mentor's sessions and the programme's own meetings */}
      <ScheduleCard
        sessions={
          mentorship
            ? getUpcomingMeetings([mentorship.id], 6).map((m) => ({
                id: m.id,
                title: m.title,
                startsAt: m.startsAt,
                durationMin: m.durationMin,
                modality: m.modality,
              }))
            : undefined
        }
        mentorName={mentor?.name}
        workspaceHref={mentorship ? `/workspace/${mentorship.id}` : undefined}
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

      {/* Competency tiles + insight */}
      <div className="stagger-in grid grid-cols-1 gap-6 lg:grid-cols-3">
        {competencies.length > 0 && (
          <Card>
            <CardHeader size="sm" icon="donut_large" title="Progress" />
            <div className="flex flex-wrap justify-around gap-6">
              {competencies.map((c) => (
                <div key={c.id} className="flex flex-col items-center text-center">
                  <ProgressRing
                    value={c.unit === 'h' ? Math.min(100, (c.value / 50) * 100) : c.value}
                    size={88}
                    strokeWidth={7}
                    color={c.tone === 'secondary' ? 'rgb(var(--secondary))' : 'rgb(var(--info))'}
                    label={`${c.label}: ${c.value}${c.unit}`}
                  >
                    <span className="text-body-lg font-semibold text-primary">
                      {c.value}
                      {c.unit === 'h' ? 'h' : '%'}
                    </span>
                  </ProgressRing>
                  <p className="mt-3 text-label-md font-semibold text-primary">{c.label}</p>
                  <p className="text-label-sm font-normal text-on-surface-variant">{c.note}</p>
                </div>
              ))}
            </div>
          </Card>
        )}

        <div
          className={
            competencies.length > 0
              ? 'flex flex-col gap-6 lg:col-span-2'
              : 'flex flex-col gap-6 lg:col-span-3'
          }
        >
          {insight && <InsightCard insight={insight} href="/network" />}

          <Card tone="glass" className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-risk-container text-on-risk-container">
                <Icon name="local_fire_department" size={28} filled />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-body-lg font-semibold text-primary">Consistency is Key</p>
                  <Chip tone="risk">x{sessions}</Chip>
                </div>
                <p className="text-label-md font-normal text-on-surface-variant">
                  You&rsquo;ve completed{' '}
                  <span className="font-semibold text-primary">{sessions} sessions</span> with your
                  mentor. Keep up the excellent engagement.
                </p>
              </div>
            </div>
            <div className="ml-auto min-w-[180px] flex-1">
              <ProgressBar
                value={(sessions / STREAK_TIER) * 100}
                barClassName="bg-risk"
                height="md"
                label="Progress to next streak tier"
              />
              <p className="mt-2 text-label-sm text-on-surface-variant">
                {toNextTier === 0
                  ? 'Top tier unlocked'
                  : `${toNextTier} session${toNextTier === 1 ? '' : 's'} to next tier`}
              </p>
            </div>
          </Card>

          {pendingGoals.length > 0 && (
            <Card>
              <CardHeader
                size="sm"
                icon="assignment_late"
                title="Goals awaiting mentor review"
                subtitle={`${pendingGoals.length} submitted`}
              />
              <ul className="flex flex-col gap-3">
                {pendingGoals.map((goal) => (
                  <li
                    key={goal.id}
                    className="flex items-start justify-between gap-4 rounded-2xl border border-outline-variant/20 bg-surface p-4"
                  >
                    <div className="min-w-0">
                      <p className="text-label-md font-semibold text-primary">{goal.title}</p>
                      <p className="text-label-sm font-normal text-on-surface-variant">
                        {goal.detail}
                      </p>
                    </div>
                    <Chip tone="info">Pending</Chip>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function MilestoneRow({
  icon,
  tone,
  title,
  meta,
}: {
  icon: 'check' | 'lock';
  tone: 'done' | 'upcoming';
  title: string;
  meta: string;
}) {
  return (
    <li className="flex items-center gap-3">
      <span
        className={
          tone === 'done'
            ? 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary-container/40 text-secondary'
            : 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-outline'
        }
      >
        <Icon name={icon} size={18} />
      </span>
      <div className="min-w-0">
        <p
          className={
            tone === 'done'
              ? 'truncate text-label-md font-semibold text-primary'
              : 'truncate text-label-md font-semibold text-on-surface-variant'
          }
        >
          {title}
        </p>
        <p className="text-label-sm font-normal text-on-surface-variant">{meta}</p>
      </div>
    </li>
  );
}
