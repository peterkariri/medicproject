'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { api, ApiError } from '@/lib/api-client';
import { safeNextPath } from '@/lib/roles';
import type { Role } from '@/lib/types';
import { CodeStep, type Challenge } from './CodeStep';

type LoginResponse =
  | ({ status: 'challenge' } & Challenge)
  | { status: 'signed-in'; role: Role };

/** Password step, then the emailed-code step when 2FA is on for the account. */
export function LoginForm({ next, demoEmail }: { next?: string; demoEmail?: string }) {
  const [email, setEmail] = useState(demoEmail ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const router = useRouter();

  function land(role: Role) {
    router.push(safeNextPath(next, role));
    router.refresh();
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setLocked(false);
    try {
      // Optionally fetch a reCAPTCHA token when the site key is configured
      let recaptchaToken: string | undefined;
      const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
      if (siteKey && typeof window !== 'undefined') {
        await new Promise<void>((res) => {
          const existing = (window as any).grecaptcha;
          if (existing && existing.execute) return res();
          const s = document.createElement('script');
          s.src = `https://www.google.com/recaptcha/api.js?render=${siteKey}`;
          s.async = true;
          s.onload = () => res();
          document.head.appendChild(s);
        });
        try {
          // @ts-ignore
          recaptchaToken = await (window as any).grecaptcha.execute(siteKey, { action: 'login' });
        } catch {
          recaptchaToken = undefined;
        }
      }

      const result = await api.post<LoginResponse>('/api/auth/login', { email, password, recaptchaToken });
      if (result.status === 'signed-in') {
        land(result.role);
        return;
      }
      setChallenge(result);
    } catch (err) {
      if (err instanceof ApiError && err.status === 423) setLocked(true);
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function verify(code: string) {
    setBusy(true);
    setError(null);
    try {
      const result = await api.post<{ role: Role }>('/api/auth/verify', {
        challengeId: challenge!.challengeId,
        code,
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
        <h1 className="text-headline-lg text-primary">Sign in</h1>
        <p className="mt-2 text-body-md text-on-surface-variant">
          Your role decides which console opens next.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-error/30 bg-error-container/50 p-4 text-label-md text-on-error-container"
        >
          <Icon name="warning" size={18} className="mt-0.5 shrink-0" />
          <span>
            {error}
            {locked && (
              <Link href="/forgot-password" className="mt-1 block font-semibold underline">
                Reset your password to unlock the account
              </Link>
            )}
          </span>
        </p>
      )}

      <Input
        label="Email address"
        showLabel
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="you@hospital.org"
      />

      <div>
        <div className="relative">
          <Input
            label="Password"
            showLabel
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••••"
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
        <div className="mt-2 text-right">
          <Link
            href="/forgot-password"
            className="text-label-sm text-on-surface-variant transition-colors hover:text-primary"
          >
            Forgot password?
          </Link>
        </div>
      </div>

      <Button type="submit" size="lg" fullWidth loading={busy} disabled={busy}>
        Continue
      </Button>

      <p className="text-center text-label-md text-on-surface-variant">
        No account yet?{' '}
        <Link href="/signup" className="font-semibold text-primary hover:underline">
          Create one
        </Link>
      </p>
    </form>
  );
}
