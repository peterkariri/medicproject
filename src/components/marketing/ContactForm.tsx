'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { ApiError, api } from '@/lib/api-client';

export function ContactForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/api/contact', { name, email, message });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send your message.');
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-outline-variant/30 bg-surface-container-lowest p-10 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary/15 text-secondary">
          <Icon name="check_circle" size={26} />
        </span>
        <h3 className="font-display text-body-lg font-bold text-primary">Message sent</h3>
        <p className="max-w-sm text-label-md text-on-surface-variant">
          Thanks for reaching out — we&rsquo;ll get back to you at {email}.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-error/30 bg-error-container/50 p-4 text-label-md text-on-error-container"
        >
          <Icon name="warning" size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
      <Input
        label="Your name"
        showLabel
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <Input
        label="Email address"
        showLabel
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.org"
        required
      />
      <Textarea
        label="Message"
        showLabel
        rows={6}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="What can we help with?"
        required
      />
      <Button type="submit" size="lg" loading={busy} disabled={busy} className="self-start rounded-full px-7">
        Send message
        <span aria-hidden>→</span>
      </Button>
    </form>
  );
}
