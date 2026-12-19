import { getCohortViewChoice, store } from './data/store';
import type { Mentorship, Person } from './types';

/**
 * Cohort years.
 *
 * Each intake's people and pairings are tagged with a cohort label instead of
 * being cleared when the next year starts, so nothing is lost. The consoles
 * show one cohort at a time: the one the viewer picked (the `ghmp_cohort`
 * cookie), otherwise the cohort the admin made current.
 *
 * Only mentors and SYPs are filtered. Coordinators, institutions and admins
 * run every year, so they always stay visible.
 *
 * With no current cohort and no choice made, nothing is filtered, which is
 * how the platform behaved before cohorts existed.
 */

import { ALL_COHORTS, UNTAGGED } from './cohort-values';

export { ALL_COHORTS, COHORT_COOKIE, UNTAGGED } from './cohort-values';

export const activeCohort = () => store.cohorts?.find((c) => c.active) ?? null;

/**
 * The cohort to show, or null for "everything". A choice naming a cohort
 * that no longer exists falls back to the current one.
 */
export function cohortView(): string | null {
  const choice = getCohortViewChoice();
  if (choice === ALL_COHORTS) return null;
  if (choice === UNTAGGED) return UNTAGGED;
  if (choice && store.cohorts?.some((c) => c.label === choice)) return choice;
  return activeCohort()?.label ?? null;
}

const FILTERED_ROLES = new Set(['mentor', 'mentee']);

export function personInCohort(person: Person, view: string | null = cohortView()): boolean {
  if (!view || !FILTERED_ROLES.has(person.role)) return true;
  const tags = person.cohorts ?? [];
  return view === UNTAGGED ? tags.length === 0 : tags.includes(view);
}

/**
 * The year a pairing belongs to: its own tag, otherwise its SYP's most
 * recent cohort (pairings made before cohorts existed have no tag).
 */
export function mentorshipCohort(m: Mentorship): string | null {
  if (m.cohort) return m.cohort;
  const mentee = store.people.find((p) => p.id === m.menteeId);
  return mentee?.cohorts?.at(-1) ?? null;
}

export function mentorshipInCohort(m: Mentorship, view: string | null = cohortView()): boolean {
  if (!view) return true;
  const cohort = mentorshipCohort(m);
  return view === UNTAGGED ? cohort === null : cohort === view;
}

/** Cohort labels: letters, digits, spaces and – - / only, so they read as a year. */
export function normaliseCohortLabel(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const label = raw.trim().replace(/\s+/g, ' ');
  if (!label || label.length > 40) return null;
  if (!/^[\p{L}\p{N} \-–/]+$/u.test(label)) return null;
  if (label === ALL_COHORTS || label === UNTAGGED) return null;
  return label;
}
