'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { api, ApiError } from '@/lib/api-client';
import { safeNextPath } from '@/lib/roles';
import type { Role } from '@/lib/types';
import { CodeStep, type Challenge } from './CodeStep';

/**
 * Sets a password for an admin-issued invite, then hands off to the same
 * emailed-code step every sign-in and the old self-service sign-up used —
 * see `redeemInvite()` in `@/lib/auth/service` for why this is a challenge
 * response rather than an immediate session.
 */
export function ClaimAccountForm({
  code,
  name,
  email,
  roleLabel,
}: {
  code: string;
  name: string;
  email: string;
  roleLabel: string;
}) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function land(role: Role) {
    router.push(safeNextPath(undefined, role));
    router.refresh();
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const result = await api.post<Challenge>('/api/invites/redeem', { code, password });
      setChallenge(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function verify(otp: string) {
    setBusy(true);
    setError(null);
    try {
      const result = await api.post<{ role: Role }>('/api/auth/verify', {
        challengeId: challenge!.challengeId,
        code: otp,
      });
      land(result.role);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That code did not work.');
    } finally {
      setBusy(false);
    }
  }

  if (challenge) {
    return (
      <CodeStep
        challenge={challenge}
        busy={busy}
        error={error}
        onVerify={verify}
        onBack={() => {
          setChallenge(null);
          setError(null);
        }}
      />
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div>
        <h1 className="text-headline-lg text-primary">Activate your account</h1>
        <p className="mt-2 text-body-md text-on-surface-variant">
          Welcome, {name.split(' ')[0] ?? name}. You&rsquo;ve been added as a {roleLabel.toLowerCase()}.
          Set a password to finish setting up{' '}
          <span className="font-semibold text-primary">{email}</span>.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-error/30 bg-error-container/50 p-4 text-label-md text-on-error-container"
        >
          <Icon name="warning" size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      <div className="relative">
        <Input
          label="Password"
          showLabel
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="At least 10 characters"
        />
        <button
          type="button"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          onClick={() => setShowPassword((s) => !s)}
          className="absolute right-3 top-7 text-on-surface-variant"
        >
          <Icon name={showPassword ? 'visibility_off' : 'visibility'} size={18} />
        </button>
      </div>

      <Input
        label="Confirm password"
        showLabel
        type={showPassword ? 'text' : 'password'}
        autoComplete="new-password"
        required
        value={confirm}
        onChange={(event) => setConfirm(event.target.value)}
        placeholder="Re-enter your password"
      />

      <Button type="submit" size="lg" fullWidth loading={busy} disabled={busy}>
        Activate account
      </Button>
    </form>
  );
}
