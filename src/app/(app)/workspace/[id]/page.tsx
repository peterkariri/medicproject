import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ActionItemsPanel } from '@/components/workspace/ActionItemsPanel';
import { AgendaPanel } from '@/components/workspace/AgendaPanel';
import { ScheduleSessionForm } from '@/components/workspace/ScheduleSessionForm';
import { SessionActions } from '@/components/workspace/SessionActions';
import { SharedNotes } from '@/components/workspace/SharedNotes';
import { AvatarGroup } from '@/components/ui/Avatar';
import { LinkButton } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip, HealthChip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon, type IconName } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { ProgressRing } from '@/components/ui/ProgressRing';
import {
  ensureWorkspace,
  getMentorship,
  getPerson,
  getUpcomingMeetings,
  hasSynthesis,
} from '@/lib/db';
import { formatDate, formatDateTime, relativeTime } from '@/lib/format';
import { computeHealth } from '@/lib/health';
import { canReadPrivate } from '@/lib/auth/access';
import { getSession } from '@/lib/session';
import type { FileKind, Person } from '@/lib/types';

export const metadata: Metadata = { title: 'Meeting Workspace' };

const FILE_ICON: Record<FileKind, IconName> = {
  pdf: 'picture_as_pdf',
  image: 'image',
  doc: 'edit_document',
  data: 'table_chart',
};

export default async function WorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const { user, role } = await getSession();
  const { id } = await params;
  const mentorship = getMentorship(id);
  if (!mentorship) notFound();

  // Shared notes, agenda and uploaded files belong to the pair. This page had
  // no ownership check at all, so any signed-in user could read any workspace
  // by URL.
  if (!canReadPrivate({ role, user }, mentorship)) notFound();

  // Pairings made by the matching engine have no workspace until first opened.
  const workspace = await ensureWorkspace(id);
  if (!workspace) notFound();

  const mentor = getPerson(mentorship.mentorId);
  const mentee = getPerson(mentorship.menteeId);
  const participants = [mentee, mentor].filter((p): p is Person => Boolean(p));
  const health = computeHealth(mentorship);
  const upcoming = getUpcomingMeetings([mentorship.id], 6);
  const nextMeeting = upcoming[0];
  const isPair = user.id === mentorship.mentorId || user.id === mentorship.menteeId;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        size="headline"
        title={`${mentee?.name ?? 'SYP'} & ${mentor?.name ?? 'Mentor'}`}
        description={mentorship.track}
        eyebrow={
          <>
            <Chip tone="success" icon="check_circle">
              Active workspace
            </Chip>
            <span className="text-label-sm font-normal text-on-surface-variant">
              Last synced {relativeTime(workspace.notesUpdatedAt)}
            </span>
          </>
        }
        actions={
          <>
            <AvatarGroup people={participants.map((p) => ({ id: p.id, name: p.name }))} size="md" />
            <LinkButton href={`/messages/${mentorship.id}`} variant="outline">
              <Icon name="send" size={18} />
              Message
            </LinkButton>
            <LinkButton href={`/workspace/${mentorship.id}/call`}>
              <Icon name="video_call" size={18} />
              Join Video Call
            </LinkButton>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          {/* AI synthesis */}
          {hasSynthesis(workspace) ? (
            <Card tone="glass">
              <CardHeader
                icon="psychology"
                title="AI Meeting Synthesis"
                subtitle={`From the ${formatDate(workspace.synthesis.sessionDate)} session`}
              />
              <div className="mb-4 flex flex-wrap gap-1.5">
                {workspace.synthesis.tags.map((tag) => (
                  <Chip key={tag} tone="primary">
                    {tag}
                  </Chip>
                ))}
              </div>
              <div className="flex flex-col gap-4">
                {workspace.synthesis.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="text-body-md text-on-surface-variant">
                    {paragraph}
                  </p>
                ))}
                <p className="rounded-2xl border border-secondary/20 bg-secondary-container/20 p-4 text-body-md text-on-secondary-container">
                  <span className="font-semibold">Key takeaway:</span>{' '}
                  {workspace.synthesis.keyTakeaway}
                </p>
              </div>
            </Card>
          ) : (
            <Card>
              <CardHeader size="sm" icon="psychology" title="Session summary" />
              <EmptyState
                icon="calendar_month"
                title="No sessions yet"
                description="Schedule your first session, then use the session room. A summary of each session appears here."
              />
            </Card>
          )}

          {/* Shared notes */}
          <Card className="flex flex-col">
            <CardHeader size="sm" icon="edit_document" title="Shared Notes" />
            <SharedNotes
              mentorshipId={mentorship.id}
              initialNotes={workspace.notes}
              updatedAt={workspace.notesUpdatedAt}
            />
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          {/* Health */}
          <Card>
            <CardHeader size="sm" icon="monitor_heart" title="Health Score" />
            <div className="flex items-center gap-5">
              <ProgressRing
                value={health.score}
                size={96}
                strokeWidth={8}
                label={`Mentorship health ${health.score}`}
              >
                <span className="text-headline-md text-primary">{health.score}%</span>
              </ProgressRing>
              <div>
                <HealthChip band={health.band} />
                <p className="mt-2 text-label-md font-normal text-on-surface-variant">
                  {health.factors[health.factors.length - 1]?.detail}
                </p>
              </div>
            </div>
            <ul className="mt-5 flex flex-col gap-2 border-t border-outline-variant/20 pt-4">
              {health.factors.slice(0, 3).map((factor) => (
                <li key={factor.label} className="flex items-center justify-between gap-3">
                  <span className="text-label-md font-normal text-on-surface-variant">
                    {factor.label}
                  </span>
                  <span className="text-label-sm text-primary">{factor.delta}</span>
                </li>
              ))}
            </ul>
          </Card>

          {/* Agenda */}
          <Card>
            <CardHeader
              size="sm"
              icon="view_agenda"
              title="Next Session Agenda"
              subtitle={
                nextMeeting ? formatDateTime(nextMeeting.startsAt) : 'Nothing scheduled yet'
              }
            />
            {nextMeeting && (
              <SessionActions meeting={nextMeeting} track={mentorship.track} className="mb-4" />
            )}
            {/* Either member of the pair can book; the mentor's bookings are
                the schedule the SYP sees on their dashboard. */}
            {isPair && (
              <div className="mb-5 border-b border-outline-variant/20 pb-5">
                <ScheduleSessionForm mentorshipId={mentorship.id} />
              </div>
            )}
            {upcoming.length > 1 && (
              <ul className="mb-5 flex flex-col gap-1 border-b border-outline-variant/20 pb-5">
                {upcoming.slice(1).map((m) => (
                  <li key={m.id} className="flex justify-between gap-3 text-label-sm">
                    <span className="truncate text-primary">{m.title}</span>
                    <span
                      className="shrink-0 font-normal text-on-surface-variant"
                      suppressHydrationWarning
                    >
                      {formatDateTime(m.startsAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <AgendaPanel mentorshipId={mentorship.id} items={workspace.agenda} />
          </Card>

          {/* Action items */}
          <Card>
            <CardHeader size="sm" icon="assignment_turned_in" title="Action Items" />
            <ActionItemsPanel
              mentorshipId={mentorship.id}
              items={workspace.actionItems}
              // Names and ids only: a client component's props are serialised
              // into the page, and the full records carry email addresses.
              participants={participants.map(({ id, name }) => ({ id, name }))}
            />
          </Card>

          {/* Repository */}
          <Card>
            <CardHeader size="sm" icon="folder_shared" title="Repository" />
            {workspace.files.length === 0 ? (
              <EmptyState icon="folder_shared" title="No shared files" />
            ) : (
              <ul className="flex flex-col gap-2">
                {workspace.files.map((file) => (
                  <li key={file.id}>
                    <div className="flex items-center gap-3 rounded-2xl border border-outline-variant/20 bg-surface p-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-container-high text-on-surface-variant">
                        <Icon name={FILE_ICON[file.kind]} size={18} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-label-md font-semibold text-primary">
                          {file.name}
                        </p>
                        <p className="truncate text-label-sm font-normal text-on-surface-variant">
                          {Math.round(file.sizeKb / 10) / 100} MB ·{' '}
                          {getPerson(file.uploadedBy)?.name ?? 'Unknown'} ·{' '}
                          {relativeTime(file.uploadedAt)}
                        </p>
                      </div>
                      <Icon name="download" size={18} className="text-outline" />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
