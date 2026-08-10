import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CallRoom } from '@/components/workspace/CallRoom';
import { LinkButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { getCalls, getMentorship, getPerson, getWorkspace } from '@/lib/db';
import { formatDateTime } from '@/lib/format';
import { getSession } from '@/lib/session';
import { canReadPrivate } from '@/lib/auth/access';
import type { Person } from '@/lib/types';

export const metadata: Metadata = { title: 'Session room' };

export default async function CallPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, role } = await getSession();
  const { id } = await params;

  const mentorship = getMentorship(id);
  const workspace = getWorkspace(id);
  if (!mentorship) notFound();

  // Only the pair may open their session room.
  if (!canReadPrivate({ role, user }, mentorship)) notFound();

  const participants = [getPerson(mentorship.menteeId), getPerson(mentorship.mentorId)].filter(
    (p): p is Person => Boolean(p),
  );
  const past = getCalls(id).filter((c) => c.endedAt);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        size="headline"
        title="Session room"
        description={mentorship.track}
        eyebrow={
          <Chip tone="primary" icon="video_camera_front">
            {participants.map((p) => p.name.split(' ').slice(-1)[0]).join(' & ')}
          </Chip>
        }
        actions={
          <LinkButton href={`/workspace/${id}`} variant="outline">
            <Icon name="arrow_back" size={18} />
            Back to workspace
          </LinkButton>
        }
      />

      <CallRoom
        mentorshipId={id}
        participants={participants}
        agenda={workspace?.agenda ?? []}
      />

      {past.length > 0 && (
        <div className="surface-1 rounded-3xl p-6">
          <h3 className="mb-4 text-body-lg font-semibold text-primary">Sessions logged here</h3>
          <ul className="flex flex-col gap-2">
            {past
              .slice()
              .reverse()
              .map((call) => (
                <li
                  key={call.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-outline-variant/20 bg-surface p-3 text-label-md"
                >
                  <span className="text-on-surface-variant">
                    {formatDateTime(call.startedAt)}
                  </span>
                  <span className="font-semibold text-primary">{call.durationMin} min</span>
                </li>
              ))}
          </ul>
        </div>
      )}
    </div>
  );
}
