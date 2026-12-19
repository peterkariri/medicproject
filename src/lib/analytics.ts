import { store } from './data/store';
import { mentorshipInCohort, personInCohort } from './cohorts';
import type { Institution, Person, Role, SeriesPoint } from './types';

/**
 * Platform analytics.
 *
 * Every figure here is derived from the working set `hydrate()` loaded out of
 * Postgres — none of it is hard-coded. That is the whole point of this module:
 * the consoles previously rendered fixed constants that never moved regardless
 * of what was in the database.
 *
 * Metrics the database cannot answer are absent rather than invented. In
 * particular `people` and `institutions` carry no created_at column, so
 * signup/growth rates over those tables are not derivable and are not reported.
 * Infrastructure figures (uptime, storage, incidents) have no source in this
 * system at all.
 */

const MONTHS_SHOWN = 6;
const WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;

interface Bucket {
  label: string;
  start: number;
  end: number;
}

/** The last `count` calendar months, oldest first. */
function monthBuckets(count = MONTHS_SHOWN): Bucket[] {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const offset = count - 1 - index;
    const start = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - offset + 1, 1);
    return {
      label: start.toLocaleString('en-GB', { month: 'short' }),
      start: start.getTime(),
      end: end.getTime(),
    };
  });
}

const at = (iso: string | null | undefined): number =>
  iso ? new Date(iso).getTime() : Number.NaN;

/** NaN compares false against both bounds, so unset timestamps drop out. */
const within = (iso: string | null | undefined, start: number, end: number): boolean => {
  const t = at(iso);
  return t >= start && t < end;
};

/* -------------------------------------------------------------------------- */
/* Activity primitives                                                         */
/* -------------------------------------------------------------------------- */

/**
 * Sessions actually held in a window.
 *
 * `endCall` marks the meeting a call was opened from as completed, so counting
 * completed meetings *and* every ended call would double-count; only calls with
 * no linked meeting are additional.
 */
function sessionsHeld(start: number, end: number): number {
  const scheduled = store.meetings.filter(
    (m) => m.status === 'completed' && within(m.startsAt, start, end),
  ).length;
  const adHoc = store.calls.filter(
    (c) => c.endedAt && !c.meetingId && within(c.endedAt, start, end),
  ).length;
  return scheduled + adHoc;
}

const messagesSent = (start: number, end: number) =>
  store.messages.filter((m) => within(m.createdAt, start, end)).length;

/**
 * Distinct people who did something attributable in a window: authored a
 * message, started a call, or submitted a goal. Mentorship `lastActivityAt` is
 * deliberately not used — it belongs to a pair, not a person.
 */
function activePeople(start: number, end: number): Set<string> {
  const ids = new Set<string>();
  store.messages.forEach((m) => {
    if (within(m.createdAt, start, end)) ids.add(m.authorId);
  });
  store.calls.forEach((c) => {
    if (within(c.startedAt, start, end)) ids.add(c.startedBy);
  });
  store.goals.forEach((g) => {
    if (within(g.submittedAt, start, end)) ids.add(g.menteeId);
  });
  return ids;
}

/* -------------------------------------------------------------------------- */
/* Series                                                                      */
/* -------------------------------------------------------------------------- */

/** Sessions held against messages exchanged, by calendar month. */
export function engagementSeries(): SeriesPoint[] {
  return monthBuckets().map(({ label, start, end }) => ({
    label,
    value: sessionsHeld(start, end),
    secondary: messagesSent(start, end),
  }));
}

/** Distinct active people, by calendar month. */
export function mauSeries(): SeriesPoint[] {
  return monthBuckets().map(({ label, start, end }) => ({
    label,
    value: activePeople(start, end).size,
  }));
}

/** Hours one mentor spent in completed calls, by calendar month. */
export function mentorHoursSeries(mentorId: string): SeriesPoint[] {
  const pairIds = new Set(
    store.mentorships.filter((m) => m.mentorId === mentorId).map((m) => m.id),
  );

  return monthBuckets().map(({ label, start, end }) => {
    const minutes = store.calls
      .filter((c) => pairIds.has(c.mentorshipId) && within(c.endedAt, start, end))
      .reduce((sum, c) => sum + (c.durationMin ?? 0), 0);
    return { label, value: Math.round((minutes / 60) * 10) / 10 };
  });
}

/**
 * Programme completion, previous cohort against current.
 *
 * `institutions.metrics` holds exactly those two data points, so the series is
 * two long: there is no per-year history in the database to draw a longer trend
 * from, and inventing intermediate years would be fiction.
 */
export function cohortOutcomeSeries(institutionId?: string): SeriesPoint[] {
  const rows = institutionId
    ? store.institutions.filter((i) => i.id === institutionId)
    : store.institutions;
  if (!rows.length) return [];

  const mean = (pick: (m: Institution['metrics']) => number) =>
    Math.round((rows.reduce((sum, i) => sum + pick(i.metrics), 0) / rows.length) * 10) / 10;

  return [
    { label: 'Previous cohort', value: mean((m) => m.programCompletionPrev) },
    { label: 'Current cohort', value: mean((m) => m.programCompletion) },
  ];
}

/* -------------------------------------------------------------------------- */
/* Distribution                                                                */
/* -------------------------------------------------------------------------- */

const TONES = ['primary', 'info', 'secondary', 'outline', 'error'] as const;

/** Mirrors `DistributionRow` in components/ui/Charts — lib must not import UI. */
export interface DistributionRow {
  label: string;
  value: number;
  tone: (typeof TONES)[number];
  highNeed?: boolean;
}

/**
 * Mentor supply by specialty, as a share of the mentor pool. A specialty is
 * high-need when its share of mentee demand outruns its share of mentor supply
 * — the shortage the coordinator console is there to surface.
 */
export function specialtyDistribution(limit = 5): DistributionRow[] {
  const mentors = store.people.filter((p) => p.role === 'mentor' && personInCohort(p));
  const mentees = store.people.filter((p) => p.role === 'mentee' && personInCohort(p));
  if (!mentors.length) return [];

  const share = (rows: Person[], specialty: string) =>
    rows.length ? (rows.filter((p) => p.specialty === specialty).length / rows.length) * 100 : 0;

  return [...new Set(mentors.map((p) => p.specialty))]
    .map((specialty) => ({
      specialty,
      supply: share(mentors, specialty),
      demand: share(mentees, specialty),
    }))
    .sort((a, b) => b.supply - a.supply)
    .slice(0, limit)
    .map((row, index) => ({
      label: row.specialty,
      value: Math.round(row.supply),
      tone: TONES[index % TONES.length]!,
      highNeed: row.demand > row.supply,
    }));
}

/* -------------------------------------------------------------------------- */
/* Aggregates                                                                  */
/* -------------------------------------------------------------------------- */

/** Platform-wide totals for the admin console. */
export function platformStats() {
  const people = store.people;
  const count = (role: Role) => people.filter((p) => p.role === role).length;

  const now = Date.now();
  const window = WINDOW_DAYS * DAY_MS;
  const mau = activePeople(now - window, now).size;
  const previousMau = activePeople(now - 2 * window, now - window).size;

  return {
    totalUsers: people.length,
    mentors: count('mentor'),
    mentees: count('mentee'),
    staff: count('coordinator') + count('institution') + count('admin'),
    activeInstitutions: store.institutions.length,
    hospitals: store.institutions.filter((i) => i.type === 'hospital').length,
    medSchools: store.institutions.filter((i) => i.type === 'medical-school').length,
    mau,
    /** Null when there is no prior window to compare against. */
    mauGrowth: previousMau
      ? Math.round(((mau - previousMau) / previousMau) * 1000) / 10
      : null,
    sessionsHeld: sessionsHeld(0, now),
    messagesExchanged: store.messages.length,
  };
}

/**
 * Programme-level totals for the coordinator console.
 *
 * `programmeId` confines every count to one tenant; omit it for the
 * platform-wide figures the public marketing page reports. This module
 * cannot import `db.ts`'s `ALL_PROGRAMMES`/`inScope` (db.ts imports this
 * module, and a cycle back would break), so "every programme" is simply "no
 * filter" rather than a shared sentinel — `db.ts` translates its
 * `ALL_PROGRAMMES` constant to `undefined` at the call site.
 */
export function programmeStats(programmeId?: string) {
  const inScope = (id: string) => programmeId === undefined || id === programmeId;
  const active = store.mentorships.filter(
    (m) => m.status === 'active' && inScope(m.programmeId) && mentorshipInCohort(m),
  );
  const now = Date.now();
  const engaged = active.filter((m) => now - at(m.lastActivityAt) <= WINDOW_DAYS * DAY_MS).length;
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();

  return {
    totalMentors: store.people.filter((p) => p.role === 'mentor' && inScope(p.programmeId) && personInCohort(p))
      .length,
    activeMentorships: active.length,
    /** Share of active pairs with any activity inside the last 30 days. */
    engagementRate: active.length ? Math.round((engaged / active.length) * 100) : 0,
    startedThisMonth: store.mentorships.filter(
      (m) => at(m.startedAt) >= monthStart && inScope(m.programmeId) && mentorshipInCohort(m),
    ).length,
  };
}
