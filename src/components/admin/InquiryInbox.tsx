'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Chip, type ChipTone } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import { relativeTime } from '@/lib/format';
import type { Inquiry, InquiryStatus } from '@/lib/types';

const TONE: Record<InquiryStatus, ChipTone> = { new: 'primary', replied: 'success', archived: 'neutral' };
const LABEL: Record<InquiryStatus, string> = { new: 'New', replied: 'Replied', archived: 'Archived' };

/**
 * Messages from the website's contact form, newest first. Reply opens the
 * admin's own email client, addressed and titled; marking it replied or
 * archiving it keeps the inbox to what still needs an answer.
 */
export function InquiryInbox({ initial, ready }: { initial: Inquiry[]; ready: boolean }) {
  const [rows, setRows] = useState(initial);
  const [showArchived, setShowArchived] = useState(false);
  const { push } = useToast();

  if (!ready) {
    return (
      <p className="rounded-2xl border border-outline-variant/40 bg-surface-container-low p-4 text-label-md text-on-surface-variant">
        Messages will appear here once the database has its inbox table. Run{' '}
        <span className="font-mono text-on-surface">20261021120000_add_inquiries_and_site_events.sql</span> in the
        Supabase SQL editor. Until then, messages are only emailed to the team.
      </p>
    );
  }

  async function setStatus(id: string, status: InquiryStatus) {
    const before = rows;
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status } : r)));
    try {
      await api.patch('/api/admin/inquiries', { id, status });
    } catch {
      setRows(before);
      push('That change could not be saved', 'error');
    }
  }

  const archived = rows.filter((r) => r.status === 'archived').length;
  const visible = rows.filter((r) => showArchived || r.status !== 'archived');

  return (
    <div className="flex flex-col gap-4">
      {visible.length === 0 ? (
        <EmptyState
          icon="inbox"
          title="No messages waiting"
          description="Messages sent through the contact form appear here."
        />
      ) : (
        <ul className="flex flex-col divide-y divide-outline-variant/20">
          {visible.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 py-4 first:pt-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="text-label-lg font-semibold text-primary">{r.name}</p>
                <a href={`mailto:${r.email}`} className="text-label-md text-secondary underline-offset-2 hover:underline">
                  {r.email}
                </a>
                <span className="text-label-sm text-on-surface-variant">{relativeTime(r.createdAt)}</span>
                <Chip tone={TONE[r.status]}>{LABEL[r.status]}</Chip>
                {!r.emailed && (
                  <span className="text-label-sm text-on-surface-variant">Not emailed — only here</span>
                )}
              </div>
              <p className="whitespace-pre-line text-body-md text-on-surface">{r.message}</p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`mailto:${r.email}?subject=${encodeURIComponent('Re: your message to Global Health Mentorships')}`}
                  className="inline-flex items-center rounded-lg bg-primary px-3 py-1.5 text-label-sm font-semibold text-on-primary"
                >
                  Reply by email
                </a>
                {r.status !== 'replied' && (
                  <Button size="sm" variant="outline" onClick={() => setStatus(r.id, 'replied')}>
                    Mark replied
                  </Button>
                )}
                {r.status !== 'archived' ? (
                  <Button size="sm" variant="ghost" onClick={() => setStatus(r.id, 'archived')}>
                    Archive
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setStatus(r.id, 'new')}>
                    Move back to inbox
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {archived > 0 && (
        <button
          type="button"
          onClick={() => setShowArchived((v) => !v)}
          className="self-start text-label-sm font-semibold text-secondary hover:underline"
        >
          {showArchived ? 'Hide archived' : `Show archived (${archived})`}
        </button>
      )}
    </div>
  );
}
