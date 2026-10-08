'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { api, ApiError } from '@/lib/api-client';

/**
 * Public account application.
 *
 * Submitting does not sign anyone in — it records an application for an admin
 * to review. The password is chosen here rather than after approval so that
 * approval is the last step for the applicant: when it lands, the credentials
 * they already have simply start working. That also keeps the flow free of
 * any emailed step, which matters while no mail transport is configured.
 */
export function ApplyForm() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    role: 'mentee',
    institutionName: '',
    specialty: '',
    stage: '',
    location: '',
    motivation: '',
    password: '',
    confirm: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const set = (key: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: event.target.value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (form.password !== form.confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await api.post('/api/auth/signup', {
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role,
        institutionName: form.institutionName,
        specialty: form.specialty,
        stage: form.stage,
        location: form.location,
        motivation: form.motivation,
      });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (submitted) {
    return (
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
          <Icon name="check_circle" size={28} />
        </span>
        <h1 className="mt-5 font-display text-[26px] font-bold text-on-surface">
          Your application is in
        </h1>
        <p className="mt-3 text-body-md leading-relaxed text-on-surface-variant">
          The programme team reviews each application by hand. Once yours is approved you can sign
          in with the email and password you just chose — there is nothing else to do and no link
          to wait for.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex items-center gap-1.5 text-label-lg font-semibold text-primary transition-colors hover:text-on-surface"
        >
          Go to sign in
          <Icon name="arrow_forward" size={16} />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-[26px] font-bold text-on-surface">Apply to join</h1>
        <p className="mt-2 text-body-sm leading-relaxed text-on-surface-variant">
          Mentors and mentees apply here. Every application is reviewed by the programme team before
          an account is opened.
        </p>
      </div>

      <Select
        label="I am applying as"
        showLabel
        value={form.role}
        onChange={set('role')}
        options={[
          { value: 'mentee', label: 'Mentee — I am looking for a mentor' },
          { value: 'mentor', label: 'Mentor — I would like to mentor others' },
        ]}
      />

      <Input label="Full name" showLabel required value={form.name} onChange={set('name')} placeholder="Dr. Amara Okafor" />
      <Input
        label="Email address"
        showLabel
        type="email"
        required
        value={form.email}
        onChange={set('email')}
        placeholder="you@hospital.org"
      />
      <Input
        label="Institution"
        showLabel
        required
        value={form.institutionName}
        onChange={set('institutionName')}
        hint="Where you currently study or work."
        placeholder="Kenyatta National Hospital"
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Specialty" showLabel value={form.specialty} onChange={set('specialty')} placeholder="Paediatrics" />
        <Input label="Stage" showLabel value={form.stage} onChange={set('stage')} placeholder="M4, PGY-2, consultant…" />
      </div>
      <Input label="Country" showLabel value={form.location} onChange={set('location')} placeholder="Kenya" />

      <Textarea
        label="Why do you want to join?"
        showLabel
        rows={3}
        value={form.motivation}
        onChange={set('motivation')}
        placeholder="Optional — but it is what the reviewer reads first."
      />

      <div className="relative">
        <Input
          label="Password"
          showLabel
          type={showPassword ? 'text' : 'password'}
          required
          value={form.password}
          onChange={set('password')}
          hint="At least 10 characters, with a letter and a number."
        />
        <button
          type="button"
          onClick={() => setShowPassword((v) => !v)}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          className="absolute right-3 top-[38px] text-outline transition-colors hover:text-primary"
        >
          <Icon name={showPassword ? 'visibility_off' : 'visibility'} size={18} />
        </button>
      </div>
      <Input
        label="Confirm password"
        showLabel
        type={showPassword ? 'text' : 'password'}
        required
        value={form.confirm}
        onChange={set('confirm')}
      />

      {error && (
        <p role="alert" className="text-label-sm font-semibold text-error">
          {error}
        </p>
      )}

      <Button type="submit" disabled={busy} className="mt-1 w-full justify-center">
        {busy ? 'Sending…' : 'Submit application'}
      </Button>

      <p className="text-center text-label-sm text-on-surface-variant">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-primary transition-colors hover:text-on-surface">
          Sign in
        </Link>
      </p>
    </form>
  );
}
