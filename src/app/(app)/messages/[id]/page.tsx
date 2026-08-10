import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MessageComposer } from '@/components/messages/MessageComposer';
import { Avatar } from '@/components/ui/Avatar';
import { LinkButton } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip, HealthChip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { getMentorship, getPerson, markThreadRead } from '@/lib/db';
import { formatDateTime } from '@/lib/format';
import { computeHealth } from '@/lib/health';
import { cn } from '@/lib/cn';
import { canReadPrivate, isParticipant } from '@/lib/auth/access';
import { getSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Conversation' };

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, role } = await getSession();
  const { id } = await params;

  const mentorship = getMentorship(id);
  if (!mentorship) notFound();

  // A thread is private to the pairing. This page used to fall back to showing
  // the messages to non-participants, which let anyone signed in read any
  // conversation by guessing the URL. `notFound()` rather than a 403 so the
  // page cannot be used to confirm which ids are real.
  if (!canReadPrivate({ role, user }, mentorship)) notFound();

  const counterpart = getPerson(
    mentorship.mentorId === user.id ? mentorship.menteeId : mentorship.mentorId,
  );
  const participant = isParticipant(mentorship, user.id);

  // Opening your own thread clears its unread badge.
  const messages = await markThreadRead(id, user.id);
  const health = computeHealth(mentorship);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        size="headline"
        title={counterpart?.name ?? 'Conversation'}
        description={mentorship.track}
        eyebrow={
          <>
            <HealthChip band={health.band} label={`Health ${health.score}`} />
            <Chip icon="send">{mentorship.messagesLast30d} messages in 30 days</Chip>
          </>
        }
        actions={
          <>
            <LinkButton href={`/workspace/${mentorship.id}`} variant="outline">
              <Icon name="video_chat" size={18} />
              Workspace
            </LinkButton>
            {counterpart && (
              <LinkButton href={`/people/${counterpart.id}`} variant="ghost">
                View profile
              </LinkButton>
            )}
          </>
        }
      />

      <Card className="flex flex-col gap-6">
        {messages.length === 0 ? (
          <EmptyState
            icon="send"
            title="No messages yet"
            description="Open the conversation — the first message counts towards engagement."
          />
        ) : (
          <ul className="flex flex-col gap-4">
            {messages.map((message) => {
              const mine = message.authorId === user.id;
              const author = getPerson(message.authorId);
              return (
                <li
                  key={message.id}
                  className={cn('flex gap-3', mine ? 'flex-row-reverse text-right' : 'flex-row')}
                >
                  <Avatar name={author?.name ?? '—'} id={author?.id} size="sm" />
                  <div className={cn('max-w-[75%]', mine && 'items-end')}>
                    <div
                      className={cn(
                        'rounded-2xl px-4 py-3 text-body-md',
                        mine
                          ? 'bg-primary text-on-primary'
                          : 'border border-outline-variant/20 bg-surface text-on-surface',
                      )}
                    >
                      {message.body}
                    </div>
                    <p className="mt-1 text-label-sm text-on-surface-variant">
                      {author?.name?.split(' ').slice(-1)[0]} · {formatDateTime(message.createdAt)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {participant ? (
          <div className="border-t border-outline-variant/20 pt-5">
            <MessageComposer mentorshipId={mentorship.id} />
          </div>
        ) : (
          <p className="flex items-center gap-2 border-t border-outline-variant/20 pt-5 text-label-md text-on-surface-variant">
            <Icon name="lock" size={16} />
            You are viewing this thread as programme staff — only the pair can post.
          </p>
        )}
      </Card>
    </div>
  );
}
