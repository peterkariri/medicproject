'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import type { ApplicationForms, Calendar, Meeting, SiteSettings } from '@/lib/calendar';

/**
 * The admin's editor for the cohort calendar and the application form links.
 * Saving updates every public page, the FAQ and the site assistant at once.
 */
export function SiteSettingsEditor({ initial, ready }: { initial: SiteSettings; ready: boolean }) {
  const [calendar, setCalendar] = useState<Calendar>(initial.calendar);
  const [forms, setForms] = useState<ApplicationForms>(initial.forms);
  const [busy, setBusy] = useState<'calendar' | 'forms' | null>(null);
  const { push } = useToast();
  const router = useRouter();

  async function save(part: 'calendar' | 'forms', reset = false) {
    if (reset && !window.confirm(`Put the ${part === 'calendar' ? 'dates' : 'form links'} back to the original ones?`)) return;
    setBusy(part);
    try {
      const res = await api.put<SiteSettings>('/api/admin/settings', {
        part,
        ...(reset ? { reset: true } : { value: part === 'calendar' ? calendar : forms }),
      });
      setCalendar(res.calendar);
      setForms(res.forms);
      push(part === 'calendar' ? 'Dates saved — the website shows them now.' : 'Form links saved.', 'success');
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : 'That could not be saved', 'error');
    } finally {
      setBusy(null);
    }
  }

  const set = <K extends keyof Calendar>(key: K, value: Calendar[K]) => setCalendar((c) => ({ ...c, [key]: value }));

  return (
    <div className="flex flex-col gap-10">
      {!ready && (
        <p className="rounded-2xl border border-outline-variant/40 bg-surface-container-low p-4 text-label-md text-on-surface-variant">
          Saving needs one database change first: run{' '}
          <span className="font-mono text-on-surface">20261219120000_add_cohorts.sql</span> in the Supabase SQL editor.
          Until then the website shows the dates below.
        </p>
      )}

      <section className="flex flex-col gap-5">
        <h3 className="text-label-lg font-bold text-primary">Cohort calendar</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Input label="Cohort name" showLabel value={calendar.label} maxLength={40} onChange={(e) => set('label', e.target.value)} />
          <DateField label="Mentor applications open" value={calendar.mentorCallOpens} onChange={(v) => set('mentorCallOpens', v)} />
          <DateField label="SYP applications open" value={calendar.menteeCallOpens} onChange={(v) => set('menteeCallOpens', v)} />
          <Input
            label="Selection and matching (when)"
            showLabel
            value={calendar.matchingMonth}
            maxLength={40}
            onChange={(e) => set('matchingMonth', e.target.value)}
          />
          <DateField label="Selection complete by" value={calendar.selectionEnds} onChange={(v) => set('selectionEnds', v)} />
          <DateField label="Launch of the mentorship" value={calendar.starts} onChange={(v) => set('starts', v)} />
          <DateField label="Closure of the mentorship" value={calendar.ends} onChange={(v) => set('ends', v)} />
          <Input label="Meeting time" showLabel value={calendar.meetingTime} maxLength={30} onChange={(e) => set('meetingTime', e.target.value)} />
        </div>
        <Textarea
          label="About the meetings (shown above the dates)"
          showLabel
          rows={3}
          maxLength={400}
          value={calendar.meetingRule}
          onChange={(e) => set('meetingRule', e.target.value)}
        />

        <DateList
          title="Programme meetings"
          notePlaceholder="e.g. Launch of the mentorship (leave empty for an ordinary meeting)"
          rows={calendar.meetings}
          onChange={(rows) => set('meetings', rows)}
        />
        <DateList
          title="Other programme dates"
          notePlaceholder="What happens, e.g. Mentor orientation mixer"
          rows={calendar.keyDates}
          onChange={(rows) => set('keyDates', rows)}
        />

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => save('calendar')} loading={busy === 'calendar'} disabled={busy !== null || !ready}>
            Save dates
          </Button>
          <Button variant="ghost" onClick={() => save('calendar', true)} disabled={busy !== null || !ready}>
            Restore the original dates
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-5">
        <h3 className="text-label-lg font-bold text-primary">Application forms</h3>
        {(['general', 'wmw'] as const).map((track) => (
          <div key={track} className="flex flex-col gap-3 rounded-2xl border border-outline-variant/30 p-4">
            <Input
              label="Programme"
              showLabel
              value={forms[track].title}
              maxLength={60}
              onChange={(e) => setForms((f) => ({ ...f, [track]: { ...f[track], title: e.target.value } }))}
            />
            {(['mentor', 'mentee'] as const).map((role) => (
              <div key={role} className="grid gap-3 sm:grid-cols-[1fr_2fr]">
                <Input
                  label={role === 'mentor' ? 'Mentor form name' : 'SYP form name'}
                  showLabel
                  value={forms[track][role].label}
                  maxLength={80}
                  onChange={(e) =>
                    setForms((f) => ({ ...f, [track]: { ...f[track], [role]: { ...f[track][role], label: e.target.value } } }))
                  }
                />
                <Input
                  label={role === 'mentor' ? 'Mentor form link' : 'SYP form link'}
                  showLabel
                  type="url"
                  value={forms[track][role].href}
                  onChange={(e) =>
                    setForms((f) => ({ ...f, [track]: { ...f[track], [role]: { ...f[track][role], href: e.target.value } } }))
                  }
                />
              </div>
            ))}
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => save('forms')} loading={busy === 'forms'} disabled={busy !== null || !ready}>
            Save form links
          </Button>
          <Button variant="ghost" onClick={() => save('forms', true)} disabled={busy !== null || !ready}>
            Restore the original links
          </Button>
        </div>
      </section>
    </div>
  );
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <Input label={label} showLabel type="date" value={value} onChange={(e) => onChange(e.target.value)} />;
}

function DateList({
  title,
  notePlaceholder,
  rows,
  onChange,
}: {
  title: string;
  notePlaceholder: string;
  rows: Meeting[];
  onChange: (rows: Meeting[]) => void;
}) {
  const update = (i: number, patch: Partial<Meeting>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-label-md font-semibold text-on-surface">{title}</legend>
      {rows.map((row, i) => (
        <div key={i} className="grid grid-cols-[10rem_1fr_auto] items-end gap-2">
          <Input label={`${title} ${i + 1}: date`} type="date" value={row.date} onChange={(e) => update(i, { date: e.target.value })} />
          <Input
            label={`${title} ${i + 1}: what happens`}
            placeholder={notePlaceholder}
            value={row.note ?? ''}
            maxLength={120}
            onChange={(e) => update(i, { note: e.target.value })}
          />
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Remove ${title.toLowerCase()} ${i + 1}`}
            onClick={() => onChange(rows.filter((_, j) => j !== i))}
          >
            Remove
          </Button>
        </div>
      ))}
      <div>
        <Button variant="outline" size="sm" onClick={() => onChange([...rows, { date: '' }])}>
          Add a date
        </Button>
      </div>
    </fieldset>
  );
}
