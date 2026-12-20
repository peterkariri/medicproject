import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CallRoom } from '@/components/workspace/CallRoom';
import { LinkButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { ensureWorkspace, getCalls, getMentorship, getPerson, sweepCalls } from '@/lib/db';
import { jitsiRoom } from '@/lib/jitsi';
import { formatDateTime } from '@/lib/format';
import { getSession } from '@/lib/session';
import { canReadPrivate } from '@/lib/auth/access';
import type { Person } from '@/lib/types';

export const metadata: Metadata = { title: 'Session room' };

export default async function CallPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, role } = await getSession();
  const { id } = await params;

  const mentorship = getMentorship(id);
  if (!mentorship) notFound();

  // Only the pair may open their session room.
  if (!canReadPrivate({ role, user }, mentorship)) notFound();
  const workspace = await ensureWorkspace(id);

  const participants = [getPerson(mentorship.menteeId), getPerson(mentorship.mentorId)].filter(
    (p): p is Person => Boolean(p),
  );
  // Close stays whose browser went quiet before showing what happened.
  await sweepCalls(id);
  const past = getCalls(id)
    .filter((c) => c.endedAt)
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
    .slice(0, 12);

  // Only the pair get a way into the call; an admin can look but not join.
  const inPair = user.id === mentorship.mentorId || user.id === mentorship.menteeId;
  const jitsi = inPair ? jitsiRoom(id, user, { moderator: user.id === mentorship.mentorId }) : null;
  const partner = getPerson(
    user.id === mentorship.mentorId ? mentorship.menteeId : mentorship.mentorId,
  );
  const nameOf = (personId: string) => getPerson(personId)?.name ?? 'Someone';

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
        partnerName={partner?.name ?? 'Your partner'}
        room={
          jitsi
            ? {
                domain: jitsi.domain,
                roomName: jitsi.roomName,
                jwt: jitsi.jwt,
                scriptUrl: jitsi.scriptUrl,
                mode: jitsi.mode,
                displayName: user.name,
                email: user.email,
              }
            : null
        }
      />

      {past.length > 0 && (
        <div className="surface-1 rounded-3xl p-6">
          <h3 className="mb-4 text-body-lg font-semibold text-primary">Recent calls</h3>
          <ul className="flex flex-col gap-2">
            {past.map((call) => {
              const who = [...new Set((call.attendance ?? []).map((a) => a.personId))];
              return (
                <li
                  key={call.id}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border border-outline-variant/20 bg-surface p-3 text-label-md"
                >
                  <span className="text-on-surface-variant" suppressHydrationWarning>
                    {formatDateTime(call.startedAt)}
                    {who.length > 0 && ` · ${who.map(nameOf).join(' & ')}`}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-semibold text-primary">{call.durationMin ?? 0} min</span>
                    {call.held === false ? (
                      <Chip tone="neutral">Not counted</Chip>
                    ) : (
                      <Chip tone="success">Session</Chip>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
