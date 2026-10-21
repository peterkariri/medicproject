'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api-client';
import { SPECIALTIES } from '@/lib/types';

export interface ProfileValues {
  title: string;
  specialty: string;
  stage: string;
  location: string;
  timezoneOffset: number | null;
  languages: string[];
  interests: string[];
  capacity?: number;
}

/** Half-hour offsets, plus the three real quarter-hour zones. */
const OFFSETS = [...Array.from({ length: 53 }, (_, i) => -12 + i / 2), 5.75, 8.75, 12.75].sort((a, b) => a - b);
const utc = (n: number) => {
  const sign = n < 0 ? '−' : '+';
  const h = Math.floor(Math.abs(n));
  const m = Math.round((Math.abs(n) - h) * 60);
  return `UTC${sign}${h}${m ? `:${String(m).padStart(2, '0')}` : ''}`;
};

/**
 * Your own profile, editable: what matching reads (focus area, interests,
 * languages, a mentor's capacity) and what your pairing sees. Name and email
 * stay with the programme team — they are what your account is known by.
 */
export function ProfileForm({ initial, isMentor }: { initial: ProfileValues; isMentor: boolean }) {
  const [title, setTitle] = useState(initial.title);
  const [specialty, setSpecialty] = useState(initial.specialty);
  const [stage, setStage] = useState(initial.stage === '—' ? '' : initial.stage);
  const [location, setLocation] = useState(initial.location);
  const [tz, setTz] = useState(initial.timezoneOffset === null ? '' : String(initial.timezoneOffset));
  const [languages, setLanguages] = useState(initial.languages.join(', '));
  const [interests, setInterests] = useState(initial.interests.join(', '));
  const [capacity, setCapacity] = useState(String(initial.capacity ?? 4));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.patch('/api/profile', {
        title,
        // Only when changed: an answer typed into the application form may
        // not be on the list, and must survive a save of the other fields.
        ...(specialty !== initial.specialty ? { specialty } : {}),
        stage,
        location,
        languages,
        interests,
        ...(tz !== '' ? { timezoneOffset: Number(tz) } : {}),
        ...(isMentor ? { capacity: Number(capacity) } : {}),
      });
      push('Profile saved');
      startTransition(() => router.refresh());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Your profile could not be saved. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <Input label="Title or role" showLabel value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Focus area"
          showLabel
          value={specialty}
          onChange={(e) => setSpecialty(e.target.value)}
          options={[
            ...((SPECIALTIES as readonly string[]).includes(initial.specialty)
              ? []
              : [{ value: initial.specialty, label: initial.specialty }]),
            ...SPECIALTIES.map((s) => ({ value: s, label: s })),
          ]}
        />
        <Input
          label={isMentor ? 'Career stage' : 'Year of study or career stage'}
          showLabel
          value={stage}
          onChange={(e) => setStage(e.target.value)}
          maxLength={60}
          placeholder="Optional"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Location" showLabel value={location} onChange={(e) => setLocation(e.target.value)} maxLength={120} required />
        <Select
          label="Time zone"
          showLabel
          value={tz}
          onChange={(e) => setTz(e.target.value)}
          options={[{ value: '', label: 'Not set' }, ...OFFSETS.map((n) => ({ value: String(n), label: utc(n) }))]}
        />
      </div>
      <Input
        label="Languages you can work in"
        showLabel
        value={languages}
        onChange={(e) => setLanguages(e.target.value)}
        hint="Separate with commas — matching weighs a shared working language."
        required
      />
      <Textarea
        label="Research and professional interests"
        showLabel
        rows={3}
        value={interests}
        onChange={(e) => setInterests(e.target.value)}
        placeholder="e.g. maternal health, health policy, implementation research"
      />
      {isMentor && (
        <Select
          label="SYPs you can mentor this cycle"
          showLabel
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
          options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: String(n) }))}
        />
      )}
      {error && (
        <p className="text-label-sm text-error" role="alert">
          {error}
        </p>
      )}
      <div>
        <Button type="submit" loading={busy}>
          Save profile
        </Button>
      </div>
    </form>
  );
}
