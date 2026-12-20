'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { ApplicantImportModal } from '@/components/coordinator/ApplicantImportModal';
import { YearLetters } from './YearLetters';
import { GroupsImportDrawer } from './GroupsImportDrawer';
import { api } from '@/lib/api-client';
import { ALL_COHORTS, COHORT_COOKIE, UNTAGGED } from '@/lib/cohort-values';
import type { YearSnapshot } from '@/lib/cohort-admin';
import { CATEGORIES, type PersonCategory } from '@/lib/categories';

interface Props {
  /** Every year, newest first. */
  years: string[];
  current: string | null;
  /** The year this page shows: a label, or ALL_COHORTS. */
  selected: string;
  snapshot: YearSnapshot;
  /** Mentors and SYPs with no year yet — last year's people before setup. */
  untaggedCount: number;
  ready: boolean;
}

/**
 * The top of the admin console: which mentorship year you're looking at,
 * its numbers, and — for that year — upload mentors, upload SYPs, match.
 * General and Women Mentoring Women are uploaded and counted apart, because
 * the engine pairs people only within their own programme.
 * The first time, it sets the years up in one step instead.
 */
export function YearPanel({ years, current, selected, snapshot, untaggedCount, ready }: Props) {
  const router = useRouter();
  const { push } = useToast();
  const [importing, setImporting] = useState<{ role: 'mentor' | 'mentee'; category: PersonCategory } | null>(null);
  const [groupsFor, setGroupsFor] = useState<PersonCategory | null>(null);
  const [busy, setBusy] = useState(false);
  const thisYear = new Date().getFullYear();
  const [previous, setPrevious] = useState(String(thisYear));
  const [next, setNext] = useState(String(thisYear + 1));
  const [result, setResult] = useState<string | null>(null);

  function choose(value: string) {
    // Following the current year needs no cookie; anything else is remembered.
    document.cookie =
      value === current
        ? `${COHORT_COOKIE}=; path=/; max-age=0; samesite=lax`
        : `${COHORT_COOKIE}=${encodeURIComponent(value)}; path=/; max-age=${60 * 60 * 24 * 180}; samesite=lax`;
    setResult(null);
    router.refresh();
  }

  async function startYear(e: React.FormEvent) {
    e.preventDefault();
    if (!window.confirm(`File the ${untaggedCount} people already here under ${previous}, and start ${next}?`)) return;
    setBusy(true);
    try {
      const res = await api.post<{ message: string }>('/api/admin/cohorts', { action: 'start', previous, next });
      document.cookie = `${COHORT_COOKIE}=; path=/; max-age=0; samesite=lax`;
      push(res.message, 'success');
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : 'The year could not be started', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function runMatching() {
    if (!snapshot.label) return;
    if (!window.confirm(`Pair the ${snapshot.unpaired} unpaired SYPs in ${snapshot.label} with ${snapshot.label} mentors?`)) return;
    setBusy(true);
    try {
      const res = await api.post<{ matchedCount: number; remainingUnpaired: number }>('/api/matching/batch');
      const text =
        res.matchedCount === 0
          ? 'Nobody new could be paired — every SYP is paired, or no mentor has a place left.'
          : `Paired ${res.matchedCount} SYPs.${res.remainingUnpaired ? ` ${res.remainingUnpaired} still need a mentor — add mentors or places.` : ''}`;
      setResult(text);
      push(text, res.matchedCount ? 'success' : 'info');
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : 'Matching could not run', 'error');
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <Panel>
        <p className="text-label-md text-on-surface-variant">
          Mentorship years need two database changes. Run{' '}
          <span className="font-mono text-on-surface">20261219120000_add_cohorts.sql</span>, then{' '}
          <span className="font-mono text-on-surface">20261219160000_add_person_category.sql</span>, in the Supabase SQL
          editor, then reload this page.
        </p>
      </Panel>
    );
  }

  // First time: everyone on the platform is last year's, with no year yet.
  if (years.length === 0) {
    return (
      <Panel>
        <h2 className="font-display text-[22px] font-bold text-primary">Start a new mentorship year</h2>
        <p className="mt-2 max-w-2xl text-label-md text-on-surface-variant">
          The {untaggedCount} mentors and SYPs on the platform now are filed under last year — kept, not deleted — and
          the new year starts empty, ready for its uploads and matching.
        </p>
        <form onSubmit={startYear} className="mt-5 flex flex-wrap items-end gap-3">
          <div className="w-40">
            <Input label="People here now are from" showLabel value={previous} maxLength={40} onChange={(e) => setPrevious(e.target.value)} />
          </div>
          <div className="w-40">
            <Input label="New year" showLabel value={next} maxLength={40} onChange={(e) => setNext(e.target.value)} />
          </div>
          <Button type="submit" loading={busy} disabled={busy || !previous.trim() || !next.trim()}>
            Start {next || 'the new year'}
          </Button>
        </form>
      </Panel>
    );
  }

  const year = snapshot.label;
  const split = (key: 'mentors' | 'mentees' | 'unpaired' | 'openPlaces') =>
    CATEGORIES.map((c) => ({ short: c.short, value: snapshot.byCategory[c.id][key] }));
  const shortfalls = CATEGORIES.map((c) => ({ ...c, ...snapshot.byCategory[c.id] })).filter(
    (c) => c.unpaired > c.openPlaces,
  );
  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="admin-year" className="text-label-md font-semibold text-on-surface">
            Mentorship year
          </label>
          <select
            id="admin-year"
            value={selected}
            onChange={(e) => choose(e.target.value)}
            className="rounded-xl border border-outline-variant/50 bg-surface-container-lowest px-3 py-2 text-body-md font-semibold text-primary outline-none focus:border-primary"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
                {y === current ? ' (current)' : ''}
              </option>
            ))}
            {untaggedCount > 0 && <option value={UNTAGGED}>No year yet ({untaggedCount})</option>}
            <option value={ALL_COHORTS}>Every year</option>
          </select>
        </div>
        {year && year !== current && (
          <p className="text-label-sm text-on-surface-variant">
            You&rsquo;re looking at {year}. The current year is {current ?? 'not set'}.
          </p>
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Figure label={`Mentors${year ? ` in ${year}` : ''}`} value={snapshot.mentors} split={split('mentors')} />
        <Figure label={`SYPs${year ? ` in ${year}` : ''}`} value={snapshot.mentees} split={split('mentees')} />
        <Figure label="SYPs still to pair" value={snapshot.unpaired} split={split('unpaired')} />
        <Figure label="Mentor places left" value={snapshot.openPlaces} split={split('openPlaces')} />
      </div>

      {/* Places can't be lent across programmes, so a shortfall is per programme. */}
      {shortfalls.length > 0 && (
        <p role="status" className="mt-4 flex items-start gap-2 rounded-lg border border-error/30 bg-error-container/40 p-3 text-label-md text-on-error-container">
          <Icon name="warning" size={18} className="mt-0.5 shrink-0" />
          <span>
            {shortfalls
              .map((c) => `${c.short}: ${c.unpaired} SYPs to pair but ${c.openPlaces} mentor place${c.openPlaces === 1 ? '' : 's'} left`)
              .join('. ')}
            . Upload more mentors for that programme, or raise their capacity, before matching.
          </span>
        </p>
      )}

      {year ? (
        <ol className="mt-6 grid gap-4 lg:grid-cols-3">
          <Step n={1} title="Upload mentors" done={snapshot.mentors > 0} detail={`${snapshot.mentors} in ${year} · one file per form`}>
            <UploadButtons role="mentor" snapshot={snapshot} busy={busy} onPick={setImporting} />
          </Step>
          <Step n={2} title="Upload SYPs" done={snapshot.mentees > 0} detail={`${snapshot.mentees} in ${year} · one file per form`}>
            <UploadButtons role="mentee" snapshot={snapshot} busy={busy} onPick={setImporting} />
          </Step>
          <Step
            n={3}
            title="Match"
            done={snapshot.mentees > 0 && snapshot.unpaired === 0}
            detail={
              snapshot.mentees === 0
                ? 'Upload mentors and SYPs first'
                : 'Each programme is matched only within itself'
            }
          >
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={runMatching}
                loading={busy}
                disabled={busy || snapshot.unpaired === 0 || snapshot.mentors === 0}
              >
                Match {year}
              </Button>
              <Link href="/matching" className="inline-flex items-center px-2 text-label-sm font-semibold text-primary hover:underline">
                Review pairs
              </Link>
            </div>
            {/* Pairs the team already made in a spreadsheet: loaded as they are, not re-matched. */}
            <div className="flex flex-col gap-1.5 border-t border-outline-variant/40 pt-3">
              <p className="text-label-sm text-on-surface-variant">Already matched in a spreadsheet?</p>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <Button key={c.id} size="sm" variant="outline" onClick={() => setGroupsFor(c.id)} disabled={busy}>
                    <Icon name="attach_file" size={16} />
                    {c.short} matched groups
                  </Button>
                ))}
              </div>
            </div>
          </Step>
          <Step
            n={4}
            title="Send letters"
            done={false}
            detail="Invites first, then — once matched — who each person is paired with"
            wide
          >
            <YearLetters year={year} />
          </Step>
        </ol>
      ) : (
        <p className="mt-6 text-label-md text-on-surface-variant">
          Pick one year to upload people into it or run its matching.
        </p>
      )}
      {result && <p className="mt-4 text-label-md text-on-surface">{result}</p>}

      {groupsFor && year && (
        <GroupsImportDrawer
          key={groupsFor}
          open
          cohort={year}
          category={groupsFor}
          onClose={() => setGroupsFor(null)}
          onDone={() => router.refresh()}
        />
      )}
      {importing && year && (
        <ApplicantImportModal
          key={`${importing.role}-${importing.category}`}
          role={importing.role}
          category={importing.category}
          open
          cohort={year}
          onClose={() => setImporting(null)}
          onImportComplete={() => router.refresh()}
        />
      )}
    </Panel>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <section className="rounded-xl surface-1 p-4 sm:p-6">
      {children}
    </section>
  );
}

function Figure({ label, value, split }: { label: string; value: number; split: { short: string; value: number }[] }) {
  return (
    <div className="rounded-lg bg-surface-container-low p-3 sm:p-4">
      <p className="text-label-sm text-on-surface-variant">{label}</p>
      <p className="mt-1 font-display text-[26px] font-semibold leading-none tracking-tight text-on-surface sm:text-[30px]">
        {value.toLocaleString()}
      </p>
      <p className="mt-1.5 text-label-sm text-on-surface-variant">
        {split.map((s) => `${s.short} ${s.value.toLocaleString()}`).join(' · ')}
      </p>
    </div>
  );
}

/** One upload per application form, so each list is filed under its own programme. */
function UploadButtons({
  role,
  snapshot,
  busy,
  onPick,
}: {
  role: 'mentor' | 'mentee';
  snapshot: YearSnapshot;
  busy: boolean;
  onPick: (pick: { role: 'mentor' | 'mentee'; category: PersonCategory }) => void;
}) {
  const noun = role === 'mentor' ? 'mentors' : 'SYPs';
  const key = role === 'mentor' ? 'mentors' : 'mentees';
  return (
    <div className="flex flex-col gap-2">
      {CATEGORIES.map((c) => {
        const count = snapshot.byCategory[c.id][key];
        return (
          <Button
            key={c.id}
            size="sm"
            variant={count ? 'outline' : 'primary'}
            onClick={() => onPick({ role, category: c.id })}
            disabled={busy}
            className="justify-between"
          >
            <span className="flex items-center gap-1.5">
              <Icon name="add" size={16} />
              {c.short} {noun}
            </span>
            <span className="text-label-sm opacity-80">{count}</span>
          </Button>
        );
      })}
    </div>
  );
}

function Step({
  n,
  title,
  detail,
  done,
  children,
  wide,
}: {
  n: number;
  title: string;
  detail: string;
  done: boolean;
  children: React.ReactNode;
  /** Spans the whole row instead of one column. */
  wide?: boolean;
}) {
  return (
    <li className={`flex flex-col gap-3 rounded-lg border border-outline-variant/40 p-4 ${wide ? 'lg:col-span-3' : ''}`}>
      <div className="flex items-center gap-3">
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-full text-label-md font-bold ${
            done ? 'bg-secondary text-on-secondary' : 'bg-primary/10 text-primary'
          }`}
        >
          {done ? <Icon name="check" size={16} /> : n}
        </span>
        <div>
          <p className="text-label-lg font-semibold text-on-surface">{title}</p>
          <p className="text-label-sm text-on-surface-variant">{detail}</p>
        </div>
      </div>
      {children}
    </li>
  );
}
