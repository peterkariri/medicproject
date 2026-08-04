'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api-client';
import { CodeStep, type Challenge } from './CodeStep';

type Step = 'email' | 'code' | 'password';

/** Reset flow: request a code, verify it, then choose a new password. */
export function ForgotPasswordForm() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const router = useRouter();
  const { push } = useToast();

  async function request(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api.post<Partial<Challenge>>('/api/auth/password', { email });
      setSentTo(email);
      if (result?.challengeId) {
        setChallenge(result as Challenge);
        setStep('code');
      }
      // No challenge means the address is not registered — we say the same thing
      // either way, so the screen stays on a neutral confirmation.
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start that reset.');
    } finally {
      setBusy(false);
    }
  }

  async function submitPassword(event: React.FormEvent) {
    event.preventDefault();
    if (password !== confirm) {
      setError('Those passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.put('/api/auth/password', {
        challengeId: challenge!.challengeId,
        code,
        password,
      });
      push('Password updated — sign in with your new password');
      router.push('/login');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reset that password.');
    } finally {
      setBusy(false);
    }
  }

  if (step === 'code' && challenge) {
    return (
      <CodeStep
        challenge={challenge}
        submitLabel="Verify code"
        busy={busy}
        error={error}
        onVerify={(value) => {
          setCode(value);
          setError(null);
          setStep('password');
        }}
        onBack={() => setStep('email')}
      />
    );
  }

  if (step === 'password') {
    return (
      <form onSubmit={submitPassword} className="flex flex-col gap-6">
        <div>
          <h1 className="text-headline-lg text-primary">Choose a new password</h1>
          <p className="mt-2 text-body-md text-on-surface-variant">
            Signing in again on other devices will be required.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-2xl border border-error/30 bg-error-container/50 p-4 text-label-md text-on-error-container"
          >
            {error}
          </p>
        )}

        <Input
          label="New password"
          showLabel
          type="password"
          required
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Input
          label="Confirm password"
          showLabel
          type="password"
          required
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />

        <Button type="submit" size="lg" fullWidth loading={busy} disabled={busy}>
          Update password
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={request} className="flex flex-col gap-6">
      <div>
        <h1 className="text-headline-lg text-primary">Reset your password</h1>
        <p className="mt-2 text-body-md text-on-surface-variant">
          Enter your email and we will send a verification code.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-2xl border border-error/30 bg-error-container/50 p-4 text-label-md text-on-error-container"
        >
          {error}
        </p>
      )}

      {sentTo && !challenge && (
        <p className="flex items-start gap-2 rounded-2xl border border-secondary/30 bg-secondary-container/25 p-4 text-label-md text-on-secondary-container">
          <Icon name="check_circle" size={18} className="mt-0.5 shrink-0" filled />
          If an account exists for {sentTo}, a reset code is on its way.
        </p>
      )}

      <Input
        label="Email address"
        showLabel
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="you@hospital.org"
      />

      <Button type="submit" size="lg" fullWidth loading={busy} disabled={busy}>
        Send reset code
      </Button>

      <p className="text-center text-label-md text-on-surface-variant">
        Remembered it?{' '}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
