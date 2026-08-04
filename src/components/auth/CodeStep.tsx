'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { api, ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';

export interface Challenge {
  challengeId: string;
  email: string;
  emailed: boolean;
  devCode?: string;
  notice?: string;
}

const LENGTH = 6;

/**
 * Six-box one-time-code entry shared by sign-in, sign-up and password reset.
 * Handles paste, arrow keys, backspace, auto-advance and the resend cooldown.
 */
export function CodeStep({
  challenge,
  submitLabel = 'Verify and continue',
  onVerify,
  onBack,
  busy,
  error,
}: {
  challenge: Challenge;
  submitLabel?: string;
  onVerify: (code: string) => void | Promise<void>;
  onBack?: () => void;
  busy?: boolean;
  error?: string | null;
}) {
  const [digits, setDigits] = useState<string[]>(() =>
    (challenge.devCode ?? '').split('').slice(0, LENGTH).concat(Array(LENGTH).fill('')).slice(0, LENGTH),
  );
  const [cooldown, setCooldown] = useState(45);
  const [resendState, setResendState] = useState<string | null>(null);
  const [notice, setNotice] = useState(challenge.notice ?? null);
  const [devCode, setDevCode] = useState(challenge.devCode ?? null);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    inputs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const code = digits.join('');

  function setDigit(index: number, value: string) {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      setDigits((current) => current.map((d, i) => (i === index ? '' : d)));
      return;
    }

    setDigits((current) => {
      const next = [...current];
      // A paste fills forward from the focused box.
      clean.split('').forEach((char, offset) => {
        if (index + offset < LENGTH) next[index + offset] = char;
      });
      return next;
    });

    const advance = Math.min(index + clean.length, LENGTH - 1);
    inputs.current[advance]?.focus();
  }

  function onKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      event.preventDefault();
      inputs.current[index - 1]?.focus();
      setDigits((current) => current.map((d, i) => (i === index - 1 ? '' : d)));
    }
    if (event.key === 'ArrowLeft' && index > 0) inputs.current[index - 1]?.focus();
    if (event.key === 'ArrowRight' && index < LENGTH - 1) inputs.current[index + 1]?.focus();
  }

  async function resend() {
    setResendState(null);
    try {
      const result = await api.post<Challenge>('/api/auth/resend', {
        challengeId: challenge.challengeId,
      });
      setCooldown(45);
      setResendState('A new code is on its way.');
      setNotice(result.notice ?? null);
      setDevCode(result.devCode ?? null);
      if (result.devCode) setDigits(result.devCode.split('').slice(0, LENGTH));
    } catch (err) {
      setResendState(err instanceof ApiError ? err.message : 'Could not resend that code.');
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void onVerify(code);
      }}
      className="flex flex-col gap-6"
    >
      <div>
        <h1 className="text-headline-lg text-primary">Check your email</h1>
        <p className="mt-2 text-body-md text-on-surface-variant">
          We sent a 6-digit code to <span className="font-semibold text-primary">{challenge.email}</span>.
          It expires in 10 minutes.
        </p>
      </div>

      {notice && (
        <p className="flex items-start gap-2 rounded-2xl border border-risk/30 bg-risk-container/60 p-4 text-label-md text-on-risk-container">
          <Icon name="warning" size={18} className="mt-0.5 shrink-0" />
          <span>
            {notice}
            {devCode && (
              <span className="mt-1 block">
                Development code: <span className="font-bold tracking-[0.3em]">{devCode}</span>
              </span>
            )}
          </span>
        </p>
      )}

      <div>
        <div className="flex justify-between gap-2" role="group" aria-label="Verification code">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputs.current[index] = el;
              }}
              value={digit}
              onChange={(event) => setDigit(index, event.target.value)}
              onKeyDown={(event) => onKeyDown(index, event)}
              inputMode="numeric"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              maxLength={LENGTH}
              aria-label={`Digit ${index + 1}`}
              className={cn(
                'h-14 w-full rounded-xl border-2 bg-surface-container-lowest text-center text-headline-md text-primary outline-none transition-colors',
                error ? 'border-error' : 'border-outline-variant/50 focus:border-primary',
              )}
            />
          ))}
        </div>
        {error && (
          <p role="alert" className="mt-2 text-label-sm text-error">
            {error}
          </p>
        )}
      </div>

      <Button type="submit" size="lg" fullWidth loading={busy} disabled={code.length < LENGTH || busy}>
        {submitLabel}
      </Button>

      <div className="flex items-center justify-between gap-3 text-label-md">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="text-on-surface-variant transition-colors hover:text-primary"
          >
            ← Use a different account
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={resend}
          disabled={cooldown > 0}
          className="text-primary transition-opacity disabled:opacity-50"
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </button>
      </div>

      {resendState && <p className="text-label-sm text-on-surface-variant">{resendState}</p>}
    </form>
  );
}
