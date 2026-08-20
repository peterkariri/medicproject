'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Input } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api-client';
import type { Meeting } from '@/lib/types';

/**
 * Books a session for a pairing.
 *
 * The server (`scheduleMeeting` in `db.ts`) rejects the booking with a 409 if
 * either the mentor or the mentee already has an overlapping session, across
 * any of their pairings — not just this one. That message is surfaced as-is,
 * since it already names who conflicts and with what.
 */
export function ScheduleSessionForm({ mentorshipId }: { mentorshipId: string }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [durationMin, setDurationMin] = useState(30);
  const [joinUrl, setJoinUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim() || !startsAt) return;
    setSaving(true);
    try {
      await api.post<Meeting>('/api/meetings', {
        mentorshipId,
        title: title.trim(),
        startsAt: new Date(startsAt).toISOString(),
        durationMin,
        joinUrl: joinUrl.trim() || undefined,
      });
      push('Session scheduled');
      setTitle('');
      setStartsAt('');
      setJoinUrl('');
      setOpen(false);
      startTransition(() => router.refresh());
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not schedule that session', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Icon name="calendar_month" size={16} />
        Schedule a session
      </Button>

      <Drawer open={open} onClose={() => setOpen(false)} title="Schedule a session">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <Input
            label="Title"
            showLabel
            placeholder="e.g. Monthly check-in"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />
          <Input
            label="Date and time"
            showLabel
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
          />
          <Input
            label="Duration (minutes)"
            showLabel
            type="number"
            min={15}
            step={15}
            value={durationMin}
            onChange={(e) => setDurationMin(Number(e.target.value) || 30)}
          />
          <Input
            label="Meeting link (optional)"
            showLabel
            type="url"
            placeholder="https://meet.google.com/..."
            hint="Google Meet, Zoom, Teams, Webex or Whereby links only."
            value={joinUrl}
            onChange={(e) => setJoinUrl(e.target.value)}
          />
          <div className="flex gap-2">
            <Button type="submit" loading={saving} disabled={!title.trim() || !startsAt}>
              Schedule
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </Drawer>
    </>
  );
}
