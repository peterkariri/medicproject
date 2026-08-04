'use client';

import Link from 'next/link';
import { useState } from 'react';
import { IconButton } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { api } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { relativeTime } from '@/lib/format';
import type { Notification } from '@/lib/types';

const TONE_STYLE: Record<Notification['tone'], string> = {
  info: 'border-l-info',
  success: 'border-l-secondary',
  risk: 'border-l-risk',
  error: 'border-l-error',
};

export function NotificationBell({
  initialItems,
  initialUnread,
  className,
}: {
  initialItems: Notification[];
  initialUnread: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(initialItems);
  const [unread, setUnread] = useState(initialUnread);

  async function openPanel() {
    setOpen(true);
    try {
      const result = await api.get<{ items: Notification[]; unread: number }>('/api/notifications');
      setItems(result.items);
      setUnread(result.unread);
    } catch {
      /* keep the server-rendered list */
    }
  }

  async function markAllRead() {
    try {
      const result = await api.post<{ items: Notification[]; unread: number }>(
        '/api/notifications',
        { action: 'read-all' },
      );
      setItems(result.items);
      setUnread(result.unread);
    } catch {
      /* non-critical */
    }
  }

  async function markRead(id: string) {
    setItems((current) => current.map((n) => (n.id === id ? { ...n, read: true } : n)));
    setUnread((n) => Math.max(0, n - 1));
    try {
      await api.patch(`/api/notifications/${id}`, { read: true });
    } catch {
      /* non-critical */
    }
  }

  return (
    <>
      <IconButton
        label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        onClick={openPanel}
        className={cn('relative', className)}
      >
        <Icon name="notifications" />
        {unread > 0 && (
          <span
            className="absolute right-2 top-2 h-2 w-2 rounded-full bg-error ring-2 ring-surface"
            aria-hidden
          />
        )}
      </IconButton>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Notifications"
        description={unread > 0 ? `${unread} unread` : 'You are all caught up'}
        footer={
          <button
            type="button"
            onClick={markAllRead}
            disabled={unread === 0}
            className="w-full rounded-lg py-2 text-label-md font-semibold text-primary transition-colors hover:bg-surface-container-high disabled:opacity-40"
          >
            Mark all as read
          </button>
        }
      >
        {items.length === 0 ? (
          <EmptyState icon="notifications" title="Nothing here yet" description="New activity will appear in this panel." />
        ) : (
          <ul className="flex flex-col gap-3">
            {items.map((n) => {
              const body = (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-label-md font-semibold text-primary">{n.title}</p>
                    {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-info" aria-label="Unread" />}
                  </div>
                  <p className="mt-1 text-label-md text-on-surface-variant">{n.body}</p>
                  <p className="mt-2 text-label-sm text-outline">{relativeTime(n.createdAt)}</p>
                </>
              );

              return (
                <li
                  key={n.id}
                  className={cn(
                    'rounded-xl border-l-4 bg-surface-container-lowest p-4 transition-colors',
                    TONE_STYLE[n.tone],
                    n.read && 'opacity-60',
                  )}
                >
                  {n.href ? (
                    <Link href={n.href} onClick={() => { void markRead(n.id); setOpen(false); }} className="block">
                      {body}
                    </Link>
                  ) : (
                    <button type="button" onClick={() => void markRead(n.id)} className="block w-full text-left">
                      {body}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Drawer>
    </>
  );
}
