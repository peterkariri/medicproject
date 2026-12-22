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
  getCurrentMentorshipsForMentee,
  getCurrentMentorshipsForMentor,
  getMentorships,
  getPerson,
  getUpcomingMeetings,
  scopeOf,
} from '@/lib/db';
import { formatDateTime, relativeTime } from '@/lib/format';
import { UNTAGGED, cohortView } from '@/lib/cohorts';
import { computeHealth } from '@/lib/health';
import { getSession } from '@/lib/session';
import type { Mentorship, Role } from '@/lib/types';

export const metadata: Metadata = { title: 'Meeting Workspace' };

/**
 * Which pairings this persona can open: this year's active ones only (the
 * year staff pick in the cohort menu, the current year for everyone else).
 * Last year's pairings stay on record, and their workspaces still open from
 * a link, but they are not listed. Participants see their own; staff see
 * every pairing in their scope — with or without a workspace yet, since one
 * opens on first visit.
 */
function visibleMentorships(role: Role, userId: string, programmeId: string): Mentorship[] {
  if (role === 'mentee') return getCurrentMentorshipsForMentee(userId);
  if (role === 'mentor') return getCurrentMentorshipsForMentor(userId);
  return getMentorships(scopeOf({ role, programmeId })).filter((m) => m.status === 'active');
}

/**
 * Cards per page. Programme staff see every pairing with a workspace, and
 * rendering all of them at once made this the heaviest page in the app —
 * 1.8 MB of HTML on the demo data, every card's markup sent twice (once as
 * HTML, once in the React payload).
 */
const PAGE_SIZE = 24;

export default async function WorkspaceIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { role, user } = await getSession();
  const rows = visibleMentorships(role, user.id, user.programmeId);
  const view = cohortView();
  const year = view && view !== UNTAGGED ? view : null;

  if (rows.length === 1) redirect(`/workspace/${rows[0]!.id}`);

  // Weakest first: for staff this list is triage, so the pairings that need
  // attention lead page one instead of landing wherever insertion put them.
  const ranked = rows
    .map((mentorship) => ({ mentorship, health: computeHealth(mentorship) }))
    .sort((a, b) => a.health.score - b.health.score);
  const pages = Math.max(1, Math.ceil(ranked.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(Number((await searchParams).page) || 1)), pages);
  const first = (page - 1) * PAGE_SIZE;
  const shown = ranked.slice(first, first + PAGE_SIZE);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={year ? `Meeting Workspace · ${year}` : 'Meeting Workspace'}
        description={`Shared agendas, notes, action items and session summaries for every ${year ? `${year} ` : ''}pairing.`}
      />

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon="video_chat"
            title="No workspaces yet"
            description={`Your workspace appears here once you have been matched${year ? ` for ${year}` : ''}.`}
            action={
              role === 'coordinator' || role === 'admin' ? (
                <LinkButton href="/matching">Open matching engine</LinkButton>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {shown.map(({ mentorship, health }) => {
              const mentor = getPerson(mentorship.mentorId);
              const mentee = getPerson(mentorship.menteeId);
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

          {pages > 1 && (
            <nav aria-label="Workspace pages" className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-label-md text-on-surface-variant">
                {first + 1}–{first + shown.length} of {ranked.length} pairings, weakest health first
              </p>
              <div className="flex gap-2">
                {page > 1 && (
                  <LinkButton href={`/workspace?page=${page - 1}`} variant="outline" size="sm">
                    Previous
                  </LinkButton>
                )}
                {page < pages && (
                  <LinkButton href={`/workspace?page=${page + 1}`} variant="outline" size="sm">
                    Next
                  </LinkButton>
                )}
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
