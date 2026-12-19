import { cohortView, mentorshipCohort, normaliseCohortLabel, UNTAGGED } from './cohorts';
import { ALL_PROGRAMMES, getCurrentMentorshipForMentee, getMentorships, getPeopleByRole } from './db';
import { activeLoad } from './matching';
import { nextId, store } from './data/store';
import { persistInsert, persistUpdate, persistUpdateMany } from './data/persist';
import { TABLES, supabase } from './supabase';
import type { Cohort } from './types';

/**
 * The admin's cohort controls. Every action here keeps data: people and
 * pairings are tagged, made current or closed, never deleted.
 */

export interface CohortSummary {
  label: string;
  active: boolean;
  mentors: number;
  mentees: number;
  pairings: number;
  activePairings: number;
}

export interface CohortOverview {
  cohorts: CohortSummary[];
  untagged: { mentors: number; mentees: number; pairings: number };
}

const inYear = (tags: string[] | undefined, label: string) => (tags ?? []).includes(label);

/**
 * Whether the database has the cohort migration. Without it the admin sees
 * a prompt to run it, rather than buttons that fail.
 */
export async function cohortsReady(): Promise<boolean> {
  if (!supabase) return true;
  const [table, column] = await Promise.all([
    supabase.from(TABLES.cohorts).select('id').limit(1),
    supabase.from(TABLES.people).select('cohorts').limit(1),
  ]);
  return !table.error && !column.error;
}

export function cohortOverview(): CohortOverview {
  const people = store.people.filter((p) => p.role === 'mentor' || p.role === 'mentee');
  const cohorts = [...store.cohorts]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((c) => {
      const pairs = store.mentorships.filter((m) => mentorshipCohort(m) === c.label);
      return {
        label: c.label,
        active: c.active,
        mentors: people.filter((p) => p.role === 'mentor' && inYear(p.cohorts, c.label)).length,
        mentees: people.filter((p) => p.role === 'mentee' && inYear(p.cohorts, c.label)).length,
        pairings: pairs.length,
        activePairings: pairs.filter((m) => m.status === 'active').length,
      };
    });
  const untaggedPeople = people.filter((p) => !(p.cohorts ?? []).length);
  return {
    cohorts,
    untagged: {
      mentors: untaggedPeople.filter((p) => p.role === 'mentor').length,
      mentees: untaggedPeople.filter((p) => p.role === 'mentee').length,
      pairings: store.mentorships.filter((m) => mentorshipCohort(m) === null).length,
    },
  };
}

export type CohortResult = { ok: true; message: string } | { ok: false; error: string };

const find = (label: string) => store.cohorts.find((c) => c.label.toLowerCase() === label.toLowerCase());

export async function createCohort(raw: unknown): Promise<CohortResult> {
  const label = normaliseCohortLabel(raw);
  if (!label) return { ok: false, error: 'Give the cohort a name such as 2027 or 2026–27 (up to 40 characters).' };
  if (find(label)) return { ok: false, error: `There is already a cohort called ${label}.` };
  const cohort: Cohort = { id: nextId('co'), label, active: false, createdAt: new Date().toISOString() };
  await persistInsert(TABLES.cohorts, cohort);
  store.cohorts.push(cohort);
  return { ok: true, message: `Created ${label}.` };
}

/** Makes one cohort current, or none (`null`) to show every year. */
export async function setActiveCohort(raw: unknown): Promise<CohortResult> {
  const target = raw === null ? null : find(String(raw ?? ''));
  if (raw !== null && !target) return { ok: false, error: 'That cohort does not exist.' };

  // Clear first: the database allows only one current cohort at a time.
  const current = store.cohorts.filter((c) => c.active && c !== target);
  await persistUpdateMany(TABLES.cohorts, current.map((c) => c.id), { active: false });
  current.forEach((c) => (c.active = false));
  if (target && !target.active) {
    await persistUpdate(TABLES.cohorts, { id: target.id }, { active: true });
    target.active = true;
  }
  return {
    ok: true,
    message: target ? `${target.label} is now the current cohort.` : 'No current cohort: every year is shown.',
  };
}

/**
 * Files everyone with no cohort under one. This is how the people imported
 * before cohorts existed get their year.
 */
export async function tagUntagged(raw: unknown): Promise<CohortResult> {
  const target = find(String(raw ?? ''));
  if (!target) return { ok: false, error: 'Choose a cohort to file them under.' };

  const people = store.people.filter(
    (p) => (p.role === 'mentor' || p.role === 'mentee') && !(p.cohorts ?? []).length,
  );
  // Pairings take the year of their SYP, so tag them before the SYPs gain one.
  const pairs = store.mentorships.filter((m) => mentorshipCohort(m) === null);

  await persistUpdateMany(TABLES.people, people.map((p) => p.id), { cohorts: [target.label] });
  people.forEach((p) => (p.cohorts = [target.label]));
  await persistUpdateMany(TABLES.mentorships, pairs.map((m) => m.id), { cohort: target.label });
  pairs.forEach((m) => (m.cohort = target.label));

  return {
    ok: true,
    message: `Filed ${people.length} ${people.length === 1 ? 'person' : 'people'} and ${pairs.length} ${
      pairs.length === 1 ? 'pairing' : 'pairings'
    } under ${target.label}.`,
  };
}

/** Marks every still-active pairing of a cohort completed, at the end of its year. */
export async function closeCohort(raw: unknown): Promise<CohortResult> {
  const target = find(String(raw ?? ''));
  if (!target) return { ok: false, error: 'That cohort does not exist.' };
  const pairs = store.mentorships.filter((m) => m.status === 'active' && mentorshipCohort(m) === target.label);
  await persistUpdateMany(TABLES.mentorships, pairs.map((m) => m.id), { status: 'completed' });
  pairs.forEach((m) => (m.status = 'completed'));
  return {
    ok: true,
    message: `Marked ${pairs.length} ${pairs.length === 1 ? 'pairing' : 'pairings'} in ${target.label} completed. Nothing was deleted.`,
  };
}

/**
 * Starts a new mentorship year in one step: everyone already on the platform
 * with no year is filed under `previous` (e.g. 2026), `next` (e.g. 2027) is
 * created and made current. Safe to repeat: existing years are reused.
 */
export async function startNewYear(rawPrevious: unknown, rawNext: unknown): Promise<CohortResult> {
  const previous = normaliseCohortLabel(rawPrevious);
  const next = normaliseCohortLabel(rawNext);
  if (!previous || !next) return { ok: false, error: 'Name both years, e.g. 2026 and 2027.' };
  if (previous.toLowerCase() === next.toLowerCase()) return { ok: false, error: 'The new year needs a different name.' };

  if (!find(previous)) {
    const made = await createCohort(previous);
    if (!made.ok) return made;
  }
  const filed = await tagUntagged(previous);
  if (!filed.ok) return filed;
  if (!find(next)) {
    const made = await createCohort(next);
    if (!made.ok) return made;
  }
  const current = await setActiveCohort(next);
  if (!current.ok) return current;
  return { ok: true, message: `${filed.message} ${next} is now the current year — upload its mentors and SYPs.` };
}

export interface YearSnapshot {
  /** The year shown, or null for every year. */
  label: string | null;
  untagged: boolean;
  mentors: number;
  mentees: number;
  /** SYPs with no pairing in this year yet. */
  unpaired: number;
  /** Places mentors have left this year. */
  openPlaces: number;
  activePairings: number;
}

/** The numbers for the year being shown — what the admin's year panel reads. */
export function yearSnapshot(): YearSnapshot {
  const view = cohortView();
  const mentors = getPeopleByRole(ALL_PROGRAMMES, 'mentor');
  const mentees = getPeopleByRole(ALL_PROGRAMMES, 'mentee');
  const pairs = getMentorships(ALL_PROGRAMMES).filter((m) => m.status === 'active');
  return {
    label: view === UNTAGGED ? null : view,
    untagged: view === UNTAGGED,
    mentors: mentors.length,
    mentees: mentees.length,
    unpaired: mentees.filter((p) => !getCurrentMentorshipForMentee(p.id)).length,
    openPlaces: mentors.reduce((sum, m) => sum + Math.max(0, (m.capacity ?? 4) - activeLoad(m.id, pairs)), 0),
    activePairings: pairs.length,
  };
}
