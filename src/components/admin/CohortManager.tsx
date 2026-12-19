'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Input, Select } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import type { CohortOverview } from '@/lib/cohort-admin';

/**
 * Cohort years, in the admin console. Each year's people stay on the
 * platform; making a cohort current is what moves the consoles, the matching
 * pool and the coordinators' rosters on to it.
 */
export function CohortManager({ initial, ready }: { initial: CohortOverview; ready: boolean }) {
  const [data, setData] = useState(initial);
  const [label, setLabel] = useState('');
  const [tagTarget, setTagTarget] = useState(initial.cohorts[0]?.label ?? '');
  const [busy, setBusy] = useState(false);
  const { push } = useToast();
  const router = useRouter();

  if (!ready) {
    return (
      <p className="rounded-2xl border border-outline-variant/40 bg-surface-container-low p-4 text-label-md text-on-surface-variant">
        Cohort years need one database change first. Run{' '}
        <span className="font-mono text-on-surface">20261219120000_add_cohorts.sql</span> in the Supabase SQL editor,
        then reload this page.
      </p>
    );
  }

  async function run(action: 'create' | 'activate' | 'tag' | 'close', value: string | null) {
    setBusy(true);
    try {
      const res = await api.post<{ message: string } & CohortOverview>('/api/admin/cohorts', { action, label: value });
      setData({ cohorts: res.cohorts, untagged: res.untagged });
      if (action === 'create') {
        setLabel('');
        if (!tagTarget && value) setTagTarget(value);
      }
      push(res.message, 'success');
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : 'That change could not be saved', 'error');
    } finally {
      setBusy(false);
    }
  }

  const untagged = data.untagged.mentors + data.untagged.mentees;
  const current = data.cohorts.find((c) => c.active);

  return (
    <div className="flex flex-col gap-5">
      <p className="text-label-md text-on-surface-variant">
        {current ? (
          <>
            The consoles, rosters and matching show <strong className="text-on-surface">{current.label}</strong>.
            Earlier years stay on the platform; anyone can switch to them from the cohort menu at the top of the page.
          </>
        ) : (
          <>No cohort is current, so every console shows everyone. Make a cohort current to start a new year.</>
        )}
      </p>

      {untagged > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-outline-variant/40 bg-surface-container-low p-4">
          <p className="text-label-md text-on-surface">
            {data.untagged.mentors} mentors and {data.untagged.mentees} SYPs
            {data.untagged.pairings ? ` (${data.untagged.pairings} pairings)` : ''} have no cohort yet — everyone
            imported before cohort years existed. File them under their year before making a new cohort current, or
            they will drop out of view.
          </p>
          {data.cohorts.length === 0 ? (
            <p className="text-label-sm text-on-surface-variant">Create their cohort below first.</p>
          ) : (
            <div className="flex flex-wrap items-end gap-2">
              <Select
                label="Cohort"
                showLabel
                value={tagTarget}
                onChange={(e) => setTagTarget(e.target.value)}
                options={data.cohorts.map((c) => ({ value: c.label, label: c.label }))}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={busy || !tagTarget}
                onClick={() => {
                  if (window.confirm(`File all ${untagged} untagged people under ${tagTarget}?`)) run('tag', tagTarget);
                }}
              >
                File them under {tagTarget || '…'}
              </Button>
            </div>
          )}
        </div>
      )}

      {data.cohorts.length > 0 && (
        <ul className="flex flex-col divide-y divide-outline-variant/20">
          {data.cohorts.map((c) => (
            <li key={c.label} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span className="text-label-lg font-semibold text-primary">{c.label}</span>
                  {c.active && (
                    <Chip tone="success" icon="check">
                      Current
                    </Chip>
                  )}
                </div>
                <span className="text-label-sm text-on-surface-variant">
                  {c.mentors} mentors · {c.mentees} SYPs · {c.pairings} pairings ({c.activePairings} active)
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {c.active ? (
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => run('activate', null)}>
                    Show every year
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      const hidden = untagged
                        ? `\n\n${untagged} untagged people will be hidden until you file them under a year.`
                        : '';
                      if (window.confirm(`Make ${c.label} the current cohort?${hidden}`)) run('activate', c.label);
                    }}
                  >
                    Make current
                  </Button>
                )}
                {c.activePairings > 0 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Mark all ${c.activePairings} active pairings in ${c.label} completed? Their records, notes and messages are kept.`,
                        )
                      )
                        run('close', c.label);
                    }}
                  >
                    Close this year
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (label.trim()) run('create', label.trim());
        }}
      >
        <div className="min-w-[12rem]">
          <Input
            label="New cohort"
            showLabel
            placeholder="e.g. 2027"
            value={label}
            maxLength={40}
            onChange={(e) => setLabel(e.target.value)}
          />
        </div>
        <Button type="submit" size="sm" disabled={busy || !label.trim()}>
          Add cohort
        </Button>
      </form>
    </div>
  );
}
