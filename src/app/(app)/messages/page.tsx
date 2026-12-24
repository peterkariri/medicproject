import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/ui/Avatar';
import { LinkButton } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { BroadcastInbox, BroadcastSender } from '@/components/messages/Broadcasts';
import { PageHeader } from '@/components/ui/PageHeader';
import { can } from '@/lib/auth/policy';
import { composerFor, inboxFor, sentBy } from '@/lib/broadcasts';
import { getThreadsFor } from '@/lib/db';
import { relativeTime } from '@/lib/format';
import { getSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Messages' };

export default async function MessagesPage() {
  const { user, role, impersonating } = await getSession();
  const threads = getThreadsFor(user.id);
  const inbox = inboxFor(user.id);
  const sender = can(role, 'broadcast.send');

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Messages"
        description={
          sender
            ? 'Announcements go to a whole group at once. Each conversation below is attached to a mentorship.'
            : 'Announcements from your programme, and one conversation for each of your mentorships.'
        }
      />

      <BroadcastInbox items={inbox} readOnly={impersonating} />

      {sender && <BroadcastSender composer={composerFor(user)} sent={sentBy(user.id)} readOnly={impersonating} />}

      <Card>
        <CardHeader
          title="Threads"
          icon="send"
          subtitle={`${threads.length} conversation${threads.length === 1 ? '' : 's'}`}
        />
        {threads.length === 0 ? (
          <EmptyState
            icon="send"
            title="No conversations yet"
            description="Threads open automatically once you are paired with a mentor or mentee."
            action={<LinkButton href="/matching">Open matching engine</LinkButton>}
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {threads.map((thread) => (
              <li key={thread.mentorship.id}>
                <Link
                  href={`/messages/${thread.mentorship.id}`}
                  className="flex items-center gap-4 rounded-2xl border border-outline-variant/20 bg-surface p-4 transition-colors hover:bg-surface-container-high"
                >
                  <Avatar
                    name={thread.counterpart?.name ?? '—'}
                    id={thread.counterpart?.id}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-label-md font-semibold text-primary">
                      {thread.counterpart?.name ?? 'Unknown'}
                    </p>
                    <p className="truncate text-label-sm text-on-surface-variant">
                      {thread.lastMessage?.body ?? 'No messages yet — say hello.'}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {thread.lastMessage && (
                      <p className="text-label-sm text-on-surface-variant">
                        {relativeTime(thread.lastMessage.createdAt)}
                      </p>
                    )}
                    {thread.unread > 0 && (
                      <Chip tone="info" className="mt-1">
                        {thread.unread} new
                      </Chip>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
