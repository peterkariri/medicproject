'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Input, Select, Textarea } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import { relativeTime } from '@/lib/format';
import type { SupportTicket } from '@/lib/types';

const CATEGORIES = ['Mentorship', 'Matching', 'Meetings', 'Research', 'Account', 'Privacy'];

/** Files a support request and keeps the caller's open tickets on screen. */
export function TicketForm({ initialTickets }: { initialTickets: SupportTicket[] }) {
  const [tickets, setTickets] = useState(initialTickets);
  const [category, setCategory] = useState(CATEGORIES[0]!);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const { push } = useToast();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const ticket = await api.post<SupportTicket>('/api/support', { category, subject, body });
      setTickets((current) => [ticket, ...current]);
      setSubject('');
      setBody('');
      push('Support request filed');
    } catch {
      push('Could not file that request', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <Select
            label="Category"
            showLabel
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            options={CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
          <Input
            label="Subject"
            showLabel
            required
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="What do you need help with?"
          />
        </div>
        <Textarea
          label="Details"
          showLabel
          rows={4}
          required
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Include the console you were on and what you expected to happen."
        />
        <Button type="submit" loading={busy} disabled={!subject.trim() || !body.trim()}>
          <Icon name="send" size={16} />
          File request
        </Button>
      </form>

      {tickets.length > 0 && (
        <div className="border-t border-outline-variant/20 pt-5">
          <h4 className="mb-3 text-label-md font-semibold text-primary">Your requests</h4>
          <ul className="flex flex-col gap-3">
            {tickets.map((ticket) => (
              <li
                key={ticket.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-outline-variant/20 bg-surface p-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-label-md font-semibold text-primary">
                    {ticket.subject}
                  </p>
                  <p className="truncate text-label-sm text-on-surface-variant">{ticket.body}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Chip>{ticket.category}</Chip>
                  <Chip tone={ticket.status === 'open' ? 'info' : 'success'}>{ticket.status}</Chip>
                  <span className="text-label-sm text-on-surface-variant">
                    {relativeTime(ticket.createdAt)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
