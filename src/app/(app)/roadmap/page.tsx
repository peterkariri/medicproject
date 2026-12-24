import type { Metadata } from 'next';
import { MilestoneTimeline } from '@/components/roadmap/MilestoneTimeline';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { ProgressBar, ProgressRing } from '@/components/ui/ProgressRing';
import { StatTile } from '@/components/ui/StatTile';
import { LinkButton } from '@/components/ui/Button';
import { can } from '@/lib/auth/policy';
import { menteeView, mentorView } from '@/lib/lms';
import {
  getCompetencies,
  getGoalsForMentee,
  getMilestones,
  getPeople,
  getPerson,
  getPrimaryMentorship,
  scopeOf,
} from '@/lib/db';
import { getSession } from '@/lib/session';
import type { Person, Role } from '@/lib/types';

export const metadata: Metadata = { title: 'Career Roadmap' };

/**
 * Resolves whose roadmap to show. `?userId=` used to be trusted outright —
 * any signed-in account could read any other person's milestones,
 * competencies and goal history just by putting their id in the URL. Now it
 * is always the caller's own roadmap unless they have programme oversight
 * over the requested person's own programme (or are admin) — the same rule
 * every other cross-person read in the app follows. Denied and unknown ids
 * both fall through to "no roadmap", the same "deny like missing" principle
 * `guardMentorship` uses, so this cannot be used to enumerate real ids.
 *
 * With no id at all, falls back to the first tracked clinician *in the
 * caller's own scope* so programme staff without a roadmap of their own
 * still see a live example.
 */
function resolveSubject(
  user: Person,
  role: Role,
  requestedId?: string,
): Person | undefined {
  if (requestedId) {
    if (requestedId === user.id) return user;
    if (!can(role, 'programme.view')) return undefined;
    const target = getPerson(requestedId);
    if (!target) return undefined;
    if (role !== 'admin' && target.programmeId !== user.programmeId) return undefined;
    return target;
  }
  if (getMilestones(user.id).length > 0) return user;
  return getPeople(scopeOf({ role, programmeId: user.programmeId })).find(
    (p) => getMilestones(p.id).length > 0,
  );
}

/** A pointer to the learning track, for the SYP who takes it or the mentor who follows them. */
function LearningCard({ role, userId }: { role: Role; userId: string }) {
  if (role === 'mentee') {
    const { modules, label } = menteeView(userId);
    const done = modules.filter((m) => m.state === 'completed').length;
    const next = modules.find((m) => m.state === 'open');
    return (
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Icon name="school" size={28} className="text-primary" />
          <div>
            <p className="text-body-lg font-semibold text-primary">Learning path · {label}</p>
            <p className="text-label-md text-on-surface-variant">
              {modules.length === 0
                ? 'The modules of your track will appear here.'
                : `${done} of ${modules.length} modules complete${next ? ` · next: ${next.title}` : ''}`}
            </p>
          </div>
        </div>
        <LinkButton href="/roadmap/learning" size="sm">Open learning path</LinkButton>
      </Card>
    );
  }
  if (role === 'mentor') {
    const view = mentorView(userId);
    const count = view.modules.length;
    return (
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Icon name="school" size={28} className="text-primary" />
          <div>
            <p className="text-body-lg font-semibold text-primary">Learning track · {view.label}</p>
            <p className="text-label-md text-on-surface-variant">
              {count === 0
                ? 'The modules of your SYPs\' track will appear here.'
                : `${count} module${count === 1 ? '' : 's'} · see where each of your SYPs is.`}
            </p>
          </div>
        </div>
        <LinkButton href="/roadmap/learning" size="sm">Open track</LinkButton>
      </Card>
    );
  }
  return null;
}

export default async function RoadmapPage({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string }>;
}) {
  const { role, user } = await getSession();
  const { userId } = await searchParams;
  const subject = resolveSubject(user, role, userId);

  if (!subject) {
    return (
      <div className="flex flex-col gap-6">
      <LearningCard role={role} userId={user.id} />
      <Card>
        <EmptyState
          icon="map"
          title="No roadmap yet"
          description="Career milestones appear here once a mentorship track is underway."
        />
      </Card>
      </div>
    );
  }

  const milestones = getMilestones(subject.id);
  const competencies = getCompetencies(subject.id);
  const completed = milestones.filter((m) => m.status === 'completed').length;
  const current = milestones.find((m) => m.status === 'current');
  const mentorship = getPrimaryMentorship(subject.id);
  const goals = getGoalsForMentee(subject.id);
  const approved = goals.filter((g) => g.status === 'approved').length;
  const isSelf = subject.id === user.id;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Career Roadmap"
        description={
          isSelf
            ? 'Your longitudinal training trajectory, milestone by milestone.'
            : `Training trajectory for ${subject.name}.`
        }
        eyebrow={
          <>
            <Chip tone="primary" icon="route">
              {subject.stage} · {subject.specialty}
            </Chip>
            {!isSelf && <Chip icon="person">{subject.name}</Chip>}
          </>
        }
      />

      <LearningCard role={role} userId={user.id} />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Milestones met"
          value={`${completed}/${milestones.length}`}
          icon="workspace_premium"
          tone="success"
          caption="Across the current training stage"
        />
        <StatTile
          label="Current milestone"
          value={`${current?.progress ?? 0}%`}
          icon="target"
          tone="info"
          caption={current?.title ?? 'All milestones complete'}
        />
        <StatTile
          label="Goals approved"
          value={`${approved}/${goals.length || 0}`}
          icon="assignment_turned_in"
          caption="Mentor-reviewed submissions"
        />
        <StatTile
          label="Sessions completed"
          value={mentorship?.sessionsCompleted ?? 0}
          icon="video_camera_front"
          caption={
            mentorship
              ? `of ${mentorship.sessionsPlanned} planned on ${mentorship.track}`
              : 'No active mentorship'
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Milestone timeline"
            icon="route"
            subtitle={current ? `Next up: ${current.title} — ${current.dueLabel}` : undefined}
          />
          <MilestoneTimeline milestones={milestones} />
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader size="sm" icon="donut_large" title="Competencies" />
            {competencies.length === 0 ? (
              <EmptyState icon="insights" title="No competency data" />
            ) : (
              <ul className="flex flex-col gap-5">
                {competencies.map((c) => {
                  const pct = c.unit === 'h' ? Math.min(100, (c.value / 50) * 100) : c.value;
                  return (
                    <li key={c.id}>
                      <div className="mb-1 flex items-baseline justify-between gap-3">
                        <span className="text-label-md font-semibold text-primary">{c.label}</span>
                        <span className="text-label-sm text-on-surface-variant">
                          {c.value}
                          {c.unit}
                        </span>
                      </div>
                      <ProgressBar
                        value={pct}
                        barClassName={c.tone === 'secondary' ? 'bg-secondary' : 'bg-info'}
                        label={c.label}
                      />
                      <p className="mt-1 text-label-sm font-normal text-on-surface-variant">
                        {c.note}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card tone="glass">
            <CardHeader size="sm" icon="tips_and_updates" title="Trajectory" />
            <div className="flex items-center gap-5">
              <ProgressRing
                value={milestones.length ? (completed / milestones.length) * 100 : 0}
                size={88}
                strokeWidth={8}
                label="Roadmap completion"
              >
                <span className="text-body-lg font-semibold text-primary">
                  {Math.round(milestones.length ? (completed / milestones.length) * 100 : 0)}%
                </span>
              </ProgressRing>
              <p className="text-label-md font-normal text-on-surface-variant">
                {completed} of {milestones.length} milestones complete.{' '}
                {current
                  ? `${current.title} is ${current.progress}% done and ${current.dueLabel.toLowerCase()}.`
                  : 'Every milestone on this stage is signed off.'}
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader size="sm" icon="assignment_late" title="Goal submissions" />
            {goals.length === 0 ? (
              <EmptyState icon="assignment_turned_in" title="No goals submitted" />
            ) : (
              <ul className="flex flex-col gap-3">
                {goals.map((goal) => (
                  <li key={goal.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-label-md font-semibold text-primary">
                        {goal.title}
                      </p>
                      <p className="truncate text-label-sm font-normal text-on-surface-variant">
                        {goal.detail}
                      </p>
                    </div>
                    <Chip
                      tone={
                        goal.status === 'approved'
                          ? 'success'
                          : goal.status === 'rejected'
                            ? 'error'
                            : 'info'
                      }
                    >
                      {goal.status}
                    </Chip>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <p className="flex items-center gap-2 text-label-sm font-normal text-on-surface-variant">
        <Icon name="lock" size={14} />
        Milestone updates are visible to {subject.name.split(' ')[1] ?? 'the mentee'} and their
        mentor only.
      </p>
    </div>
  );
}
