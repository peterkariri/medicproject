'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Checkbox, Input, Select, Textarea } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api-client';
import type { composerFor, InboxItem, SentItem } from '@/lib/broadcasts';
import { cn } from '@/lib/cn';
import { relativeTime } from '@/lib/format';

type Composer = ReturnType<typeof composerFor>;

const FROM_ROLE: Record<string, string> = {
  admin: 'Admin',
  coordinator: 'Programme coordinator',
  mentor: 'Your mentor',
};

/** Announcements sent to this person. Opening one marks it read. */
export function BroadcastInbox({ items, readOnly }: { items: InboxItem[]; readOnly: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  if (items.length === 0) return null;
  const unread = items.filter((i) => !i.read).length;

  const toggle = async (item: InboxItem) => {
    setOpen(open === item.id ? null : item.id);
    if (!item.read && !readOnly) {
      try {
        await api.post(`/api/broadcasts/${item.id}/read`);
        startTransition(() => router.refresh());
      } catch {
        /* Marking read is a nicety: never block reading on it. */
      }
    }
  };

  return (
    <Card>
      <CardHeader
        title="Announcements"
        icon="notifications"
        subtitle={unread ? `${unread} new` : `${items.length} announcement${items.length === 1 ? '' : 's'}`}
      />
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => toggle(item)}
              aria-expanded={open === item.id}
              className={cn(
                'w-full rounded-2xl border p-4 text-left transition-colors hover:bg-surface-container-high',
                item.read ? 'border-outline-variant/20 bg-surface' : 'border-primary/30 bg-primary/5',
              )}
            >
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className={cn('text-label-md text-primary', !item.read && 'font-bold')}>{item.title}</p>
                  <p className="text-label-sm text-on-surface-variant">
                    {item.from} · {FROM_ROLE[item.fromRole] ?? item.fromRole} · {relativeTime(item.createdAt)}
                  </p>
                </div>
                {!item.read && <Chip tone="info">New</Chip>}
              </div>
              {open === item.id ? (
                <p className="mt-3 whitespace-pre-line text-body-md text-on-surface">{item.body}</p>
              ) : (
                <p className="mt-1 truncate text-label-sm text-on-surface-variant">{item.body}</p>
              )}
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** The send form and what this person has sent. */
export function BroadcastSender({
  composer,
  sent,
  readOnly,
}: {
  composer: Composer;
  sent: SentItem[];
  readOnly: boolean;
}) {
  const router = useRouter();
  const { push } = useToast();
  const [, startTransition] = useTransition();
  const single = composer.audiences.length === 1;
  const [audience, setAudience] = useState<string[]>(single ? [composer.audiences[0].role] : []);
  const [category, setCategory] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [email, setEmail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  const count = composer.audiences
    .filter((a) => audience.includes(a.role))
    .reduce((n, a) => n + ((category === 'general' ? a.general : category === 'wmw' ? a.wmw : a.count) ?? a.count), 0);

  /** Sends the email copies a batch at a time until none are left. */
  const sendEmails = async (id: string) => {
    const skip: string[] = [];
    let sent = 0;
    for (;;) {
      const r = await api.post<{ sent: number; failed: { personId: string }[]; remaining: number }>(
        `/api/broadcasts/${id}/email`,
        { skip },
      );
      sent += r.sent;
      skip.push(...r.failed.map((f) => f.personId));
      setProgress(`Emailing… ${sent} sent${r.remaining ? `, ${r.remaining} to go` : ''}`);
      if (r.remaining === 0) return { sent, failed: skip.length };
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const made = await api.post<{ id: string; recipients: number; emailWanted: boolean }>('/api/broadcasts', {
        audience,
        category: category || null,
        title,
        body,
        email,
      });
      let note = `Sent to ${made.recipients} ${made.recipients === 1 ? 'person' : 'people'}`;
      if (made.emailWanted) {
        const r = await sendEmails(made.id);
        note += `, ${r.sent} emailed${r.failed ? ` (${r.failed} could not be emailed)` : ''}`;
      }
      push(note);
      setTitle('');
      setBody('');
      setEmail(false);
      if (!single) setAudience([]);
      startTransition(() => router.refresh());
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Something went wrong. Try again.', 'error');
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const resume = async (id: string) => {
    setBusy(true);
    try {
      const r = await sendEmails(id);
      push(`${r.sent} emailed${r.failed ? `, ${r.failed} could not be emailed` : ''}`);
      startTransition(() => router.refresh());
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Something went wrong. Try again.', 'error');
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  return (
    <Card>
      <CardHeader title="Send an announcement" icon="notifications" subtitle="One message to a whole group. Nobody replies to it here." />
      {readOnly ? (
        <p className="flex items-center gap-2 text-label-md text-on-surface-variant">
          <Icon name="visibility" size={18} />
          Console preview: read only.
        </p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-label-sm text-on-surface-variant">To</legend>
            <div className="flex flex-wrap gap-4">
              {composer.audiences.map((a) => (
                <Checkbox
                  key={a.role}
                  label={`${a.label} (${a.count})`}
                  checked={audience.includes(a.role)}
                  disabled={single}
                  onChange={(e) =>
                    setAudience(e.target.checked ? [...audience, a.role] : audience.filter((r) => r !== a.role))
                  }
                />
              ))}
            </div>
          </fieldset>
          {composer.canNarrow && (
            <Select
              label="Programme"
              showLabel
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={[
                { value: '', label: 'Everyone (General and WMW)' },
                { value: 'general', label: 'General mentorship only' },
                { value: 'wmw', label: 'WMW only' },
              ]}
            />
          )}
          <Input label="Title" showLabel value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
          <Textarea label="Message" showLabel rows={5} value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} required />
          <Checkbox label="Also send it by email" checked={email} onChange={(e) => setEmail(e.target.checked)} />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={busy || audience.length === 0 || count === 0}>
              <Icon name="send" size={18} />
              {busy ? 'Sending…' : `Send to ${count} ${count === 1 ? 'person' : 'people'}`}
            </Button>
            {progress && <span className="text-label-sm text-on-surface-variant">{progress}</span>}
          </div>
        </form>
      )}

      {sent.length > 0 && (
        <div className="mt-8">
          <h4 className="mb-2 text-label-md font-semibold text-primary">Sent ({sent.length})</h4>
          <ul className="flex flex-col divide-y divide-outline-variant/20">
            {sent.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-label-md font-semibold text-primary">{s.title}</p>
                  <p className="text-label-sm text-on-surface-variant">
                    To {s.to} · {relativeTime(s.createdAt)} · read by {s.read} of {s.recipients}
                    {s.emailWanted && (s.emailsOwed ? ` · ${s.emailsOwed} emails not sent` : ' · emailed')}
                  </p>
                </div>
                {s.emailsOwed > 0 && !readOnly && (
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => resume(s.id)}>
                    Send the rest by email
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
