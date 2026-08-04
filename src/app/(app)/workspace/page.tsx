import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Avatar } from '@/components/ui/Avatar';
import { LinkButton } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip, HealthChip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import {
  getMentorship,
  getMentorshipsForMentee,
  getMentorshipsForMentor,
  getPerson,
  getUpcomingMeetings,
  getWorkspaces,
} from '@/lib/db';
import { formatDateTime, relativeTime } from '@/lib/format';
import { computeHealth } from '@/lib/health';
import { getSession } from '@/lib/session';
import type { Mentorship, Role } from '@/lib/types';

export const metadata: Metadata = { title: 'Meeting Workspace' };

/**
 * Which pairings this persona can open. Participants see their own; programme
 * staff see every pairing that has a workspace behind it.
 */
function visibleMentorships(role: Role, userId: string): Mentorship[] {
  const withWorkspace = (list: Mentorship[]) => {
    const ids = new Set(getWorkspaces().map((w) => w.mentorshipId));
    return list.filter((m) => ids.has(m.id));
  };

  if (role === 'mentee') return withWorkspace(getMentorshipsForMentee(userId));
  if (role === 'mentor') return withWorkspace(getMentorshipsForMentor(userId));

  return getWorkspaces()
    .map((w) => getMentorship(w.mentorshipId))
    .filter((m): m is Mentorship => Boolean(m));
}

export default async function WorkspaceIndexPage() {
  const { role, user } = await getSession();
  const rows = visibleMentorships(role, user.id);

  if (rows.length === 1) redirect(`/workspace/${rows[0]!.id}`);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Meeting Workspace"
        description="Shared agendas, notes, action items and AI session synthesis for every pairing."
      />

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon="video_chat"
            title="No workspaces yet"
            description="A workspace opens automatically once a mentorship is approved."
            action={<LinkButton href="/matching">Open matching engine</LinkButton>}
          />
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((mentorship) => {
            const mentor = getPerson(mentorship.mentorId);
            const mentee = getPerson(mentorship.menteeId);
            const health = computeHealth(mentorship);
            const next = getUpcomingMeetings([mentorship.id], 1)[0];
            return (
              <li key={mentorship.id}>
                <Card interactive className="flex h-full flex-col justify-between">
                  <CardHeader
                    size="sm"
                    title={`${mentee?.name ?? 'Mentee'} & ${mentor?.name ?? 'Mentor'}`}
                    subtitle={mentorship.track}
                    action={<HealthChip band={health.band} label={`${health.score}`} />}
                  />
                  <div className="mb-4 flex items-center gap-2">
                    <Avatar name={mentee?.name ?? '—'} id={mentee?.id} size="sm" />
                    <Avatar name={mentor?.name ?? '—'} id={mentor?.id} size="sm" />
                    <Chip tone="neutral">
                      {mentorship.sessionsCompleted}/{mentorship.sessionsPlanned} sessions
                    </Chip>
                  </div>
                  <p className="mb-4 flex items-center gap-1.5 text-label-sm font-normal text-on-surface-variant">
                    <Icon name="schedule" size={14} />
                    {next
                      ? formatDateTime(next.startsAt)
                      : `Last activity ${relativeTime(mentorship.lastActivityAt)}`}
                  </p>
                  <LinkButton href={`/workspace/${mentorship.id}`} variant="outline" fullWidth size="sm">
                    Open workspace
                  </LinkButton>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
