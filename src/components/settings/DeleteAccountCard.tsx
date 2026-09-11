'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Input } from '@/components/ui/Field';
import { api, ApiError } from '@/lib/api-client';

/**
 * Self-service, permanent account deletion — the one privacy control every
 * real person on a system like this should be able to reach without having
 * to email and hope someone acts on it manually.
 */
export function DeleteAccountCard() {
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleDelete(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.delete('/api/account', { password });
      router.push('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete your account. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card tone="glass" className="border-error/30">
      <CardHeader size="sm" icon="warning" title="Danger zone" />
      {!confirming ? (
        <>
          <p className="mb-4 text-label-md text-on-surface-variant">
            Permanently delete your account. Your login is removed immediately; your name and email
            are cleared from your profile. Anything tied to a mentorship you were part of stays visible
            to the other person in it, attributed to &ldquo;Deleted user.&rdquo;
          </p>
          <Button variant="outline" size="sm" onClick={() => setConfirming(true)} className="text-error">
            Delete my account
          </Button>
        </>
      ) : (
        <form onSubmit={handleDelete} className="flex flex-col gap-4">
          <p className="text-label-md text-on-surface-variant">
            This can&rsquo;t be undone. Enter your password to confirm.
          </p>
          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-2xl border border-error/30 bg-error-container/50 p-3 text-label-sm text-on-error-container">
              <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </p>
          )}
          <Input
            label="Current password"
            showLabel
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex gap-2">
            <Button type="submit" loading={busy} disabled={busy} className="bg-error text-on-error hover:bg-error/90">
              Permanently delete
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setConfirming(false);
                setPassword('');
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
