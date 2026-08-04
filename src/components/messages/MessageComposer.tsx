'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import type { Message } from '@/lib/types';

/**
 * Sends a message into a mentorship thread. Delivery is a real state change —
 * it raises the pairing's 30-day message count and resets its recency clock —
 * so the page is refreshed to pick up the new health score.
 */
export function MessageComposer({
  mentorshipId,
  placeholder = 'Write a message…',
  onSent,
}: {
  mentorshipId: string;
  placeholder?: string;
  onSent?: (message: Message) => void;
}) {
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if (!text) return;

    setSending(true);
    try {
      const message = await api.post<Message>('/api/messages', { mentorshipId, body: text });
      setBody('');
      onSent?.(message);
      push('Message sent');
      startTransition(() => router.refresh());
    } catch {
      push('Could not send that message', 'error');
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-3">
      <Textarea
        label="Message"
        rows={3}
        value={body}
        placeholder={placeholder}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') void send(event);
        }}
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-label-sm text-on-surface-variant">⌘↵ to send</span>
        <Button type="submit" size="sm" loading={sending} disabled={!body.trim()}>
          <Icon name="send" size={16} />
          Send
        </Button>
      </div>
    </form>
  );
}
