'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { formatDateTime, relativeTime } from '@/lib/format';

export interface SessionRow {
  id: string;
  createdAt: string;
  expiresAt: number;
  userAgent: string | null;
  current: boolean;
}

/** Two-factor toggle, password change and device sessions — all live. */
export function SecurityPanel({
  twoFactorEnabled,
  sessions,
  lastLoginAt,
}: {
  twoFactorEnabled: boolean;
  sessions: SessionRow[];
  lastLoginAt: string | null;
}) {
  const [twoFactor, setTwoFactor] = useState(twoFactorEnabled);
  const [rows, setRows] = useState(sessions);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  async function toggleTwoFactor() {
    const value = !twoFactor;
    setTwoFactor(value);
    try {
      await api.patch('/api/account', { twoFactorEnabled: value });
      push(value ? 'Email 2FA is on for this account' : 'Email 2FA is off');
      startTransition(() => router.refresh());
    } catch {
      setTwoFactor(!value);
      push('Could not change that setting', 'error');
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.patch('/api/account', { currentPassword: current, newPassword: next });
      setCurrent('');
      setNext('');
      push('Password updated');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update that password.');
    } finally {
      setBusy(false);
    }
  }

  async function revokeOthers() {
    try {
      const result = await api.patch<{ sessions: SessionRow[] }>('/api/account', {
        revokeOthers: true,
      });
      setRows(result.sessions);
      push('Other devices signed out');
    } catch {
      push('Could not sign those devices out', 'error');
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader
          size="sm"
          icon="lock"
          title="Two-factor authentication"
          subtitle="A 6-digit code emailed at every sign-in"
        />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-md text-label-md text-on-surface-variant">
            {twoFactor
              ? 'Sign-in requires the code we email you. Keep this on for accounts with programme data.'
              : 'Sign-in uses your password alone. Turning this on adds an emailed code.'}
          </p>
          <button
            type="button"
            role="switch"
            aria-checked={twoFactor}
            onClick={toggleTwoFactor}
            className={cn(
              'relative h-7 w-12 shrink-0 rounded-full transition-colors',
              twoFactor ? 'bg-secondary' : 'bg-surface-container-highest',
            )}
          >
            <span
              className={cn(
                'absolute top-1 h-5 w-5 rounded-full bg-surface-container-lowest shadow transition-all',
                twoFactor ? 'left-6' : 'left-1',
              )}
            />
          </button>
        </div>
        {lastLoginAt && (
          <p className="mt-4 flex items-center gap-2 border-t border-outline-variant/20 pt-4 text-label-sm text-on-surface-variant">
            <Icon name="schedule" size={14} />
            Last sign-in {relativeTime(lastLoginAt)}
          </p>
        )}
      </Card>

      <Card>
        <CardHeader size="sm" icon="edit" title="Change password" />
        <form onSubmit={changePassword} className="flex flex-col gap-4">
          {error && (
            <p
              role="alert"
              className="rounded-2xl border border-error/30 bg-error-container/50 p-3 text-label-md text-on-error-container"
            >
              {error}
            </p>
          )}
          <Input
            label="Current password"
            showLabel
            type="password"
            autoComplete="current-password"
            required
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
          <Input
            label="New password"
            showLabel
            type="password"
            autoComplete="new-password"
            required
            value={next}
            onChange={(event) => setNext(event.target.value)}
            hint="At least 10 characters, with a letter and a number."
          />
          <Button type="submit" loading={busy} disabled={busy || !current || !next}>
            Update password
          </Button>
        </form>
      </Card>

      <Card>
        <CardHeader
          size="sm"
          icon="switch_account"
          title="Active sessions"
          subtitle={`${rows.length} device${rows.length === 1 ? '' : 's'}`}
          action={
            rows.length > 1 && (
              <Button size="sm" variant="outline" onClick={revokeOthers}>
                Sign out others
              </Button>
            )
          }
        />
        <ul className="flex flex-col gap-3">
          {rows.map((session) => (
            <li
              key={session.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-outline-variant/20 bg-surface p-4"
            >
              <div className="min-w-0">
                <p className="truncate text-label-md font-semibold text-primary">
                  {session.userAgent?.split(')')[0]?.replace(/^Mozilla\/[\d.]+ \(/, '') ??
                    'Unknown device'}
                </p>
                <p className="text-label-sm text-on-surface-variant">
                  Started {formatDateTime(session.createdAt)}
                </p>
              </div>
              {session.current && (
                <span className="rounded-full bg-secondary-container/30 px-3 py-1 text-label-sm text-on-secondary-container">
                  This device
                </span>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
