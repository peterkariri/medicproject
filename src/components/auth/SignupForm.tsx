'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { api, ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { ROLE_HOME, ROLE_LABELS } from '@/lib/roles';
import type { Institution, Role, Specialty } from '@/lib/types';
import { CodeStep, type Challenge } from './CodeStep';

const SPECIALTIES: Specialty[] = [
  'Internal Medicine',
  'Cardiology',
  'Neurology',
  'Oncology',
  'Surgery',
  'Pediatric Surgery',
  'Pediatrics',
  'Emergency Medicine',
  'Psychiatry',
  'Global Health',
];

// 'admin' is deliberately never offered here — self-service signup granting
// platform-wide access would be a serious privilege-escalation hole. An
// admin is created from the admin console instead (AddAdminForm), where
// creating one always means an existing admin vouched for it.
const SELECTABLE_ROLES: { role: Role; blurb: string }[] = [
  { role: 'mentee', blurb: 'Track your roadmap, sessions and goals.' },
  { role: 'mentor', blurb: 'Carry mentees and review their goals.' },
  { role: 'coordinator', blurb: 'Run a programme and its at-risk queue.' },
];

const STAGES = ['M3', 'M4', 'PGY-1', 'PGY-2', 'PGY-3', 'Fellow', 'Attending', '—'];

function strength(password: string): { score: number; label: string } {
  let score = 0;
  if (password.length >= 10) score += 1;
  if (password.length >= 14) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^\w\s]/.test(password)) score += 1;
  const label = score <= 2 ? 'Weak' : score === 3 ? 'Fair' : score === 4 ? 'Strong' : 'Excellent';
  return { score, label };
}

/** Account creation: profile → password → emailed verification code. */
export function SignupForm({ institutions }: { institutions: Institution[] }) {
  const [role, setRole] = useState<Role>('mentee');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [specialty, setSpecialty] = useState<Specialty>('Internal Medicine');
  const [stage, setStage] = useState('PGY-1');
  const [institutionId, setInstitutionId] = useState(institutions[0]?.id ?? '');
  const [location, setLocation] = useState('');
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const pw = useMemo(() => strength(password), [password]);
  const isClinician = role === 'mentee' || role === 'mentor';

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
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
          recaptchaToken = await (window as any).grecaptcha.execute(siteKey, { action: 'signup' });
        } catch {
          recaptchaToken = undefined;
        }
      }

      const result = await api.post<Challenge>('/api/auth/signup', {
        name,
        email,
        password,
        role,
        specialty: isClinician ? specialty : undefined,
        stage: isClinician ? stage : '—',
        institutionId,
        location,
        title:
          role === 'mentor'
            ? `${specialty} Attending`
            : role === 'coordinator'
              ? 'Programme Coordinator'
              : role === 'institution'
                ? 'Institutional Lead'
                : undefined,
      });
      setChallenge(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create that account.');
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
      router.push(ROLE_HOME[result.role]);
      router.refresh();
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
        submitLabel="Activate my account"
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
        <h1 className="text-headline-lg text-primary">Create your account</h1>
        <p className="mt-2 text-body-md text-on-surface-variant">
          We email a 6-digit code to verify it is really you.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-error/30 bg-error-container/50 p-4 text-label-md text-on-error-container"
        >
          <Icon name="warning" size={18} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}

      <fieldset>
        <legend className="mb-2 text-label-sm text-on-surface-variant">I am joining as</legend>
        <div className="grid grid-cols-2 gap-2">
          {SELECTABLE_ROLES.map((option) => (
            <button
              key={option.role}
              type="button"
              onClick={() => setRole(option.role)}
              aria-pressed={role === option.role}
              className={cn(
                'rounded-2xl border p-3 text-left transition-colors',
                role === option.role
                  ? 'border-primary/40 bg-primary-fixed/25'
                  : 'border-outline-variant/40 hover:bg-surface-container-high',
              )}
            >
              <span className="block text-label-md font-semibold text-primary">
                {ROLE_LABELS[option.role]}
              </span>
              <span className="block text-label-sm text-on-surface-variant">{option.blurb}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <Input
        label="Full name"
        showLabel
        required
        autoComplete="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="Dr. Amara Okonkwo"
      />

      <Input
        label="Work email"
        showLabel
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="you@hospital.org"
        hint="The verification code goes to this address."
      />

      <div>
        <div className="relative">
          <Input
            label="Password"
            showLabel
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="new-password"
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
        {password && (
          <div className="mt-2 flex items-center gap-3">
            <div className="flex h-1.5 flex-1 gap-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className={cn(
                    'h-full flex-1 rounded-full',
                    i < pw.score
                      ? pw.score <= 2
                        ? 'bg-error'
                        : pw.score === 3
                          ? 'bg-risk'
                          : 'bg-secondary'
                      : 'bg-surface-container-highest',
                  )}
                />
              ))}
            </div>
            <span className="text-label-sm text-on-surface-variant">{pw.label}</span>
          </div>
        )}
      </div>

      {isClinician && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Specialty"
            showLabel
            value={specialty}
            onChange={(event) => setSpecialty(event.target.value as Specialty)}
            options={SPECIALTIES.map((s) => ({ value: s, label: s }))}
          />
          <Select
            label="Training stage"
            showLabel
            value={stage}
            onChange={(event) => setStage(event.target.value)}
            options={STAGES.map((s) => ({ value: s, label: s }))}
          />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Institution"
          showLabel
          value={institutionId}
          onChange={(event) => setInstitutionId(event.target.value)}
          options={institutions.map((i) => ({ value: i.id, label: i.shortName }))}
        />
        <Input
          label="Location"
          showLabel
          value={location}
          onChange={(event) => setLocation(event.target.value)}
          placeholder="Nairobi, KE"
        />
      </div>

      <Button type="submit" size="lg" fullWidth loading={busy} disabled={busy}>
        Create account
      </Button>

      <p className="text-center text-label-md text-on-surface-variant">
        Already registered?{' '}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
