import { computeHealth } from './health';
import { categoryOf } from './categories';
import type {
  MatchReason,
  MatchResult,
  MatchWeights,
  MatchingPolicy,
  Mentorship,
  Person,
} from './types';

/**
 * Mentor/mentee compatibility scoring.
 *
 * Every recommendation the product shows must be explainable, so the engine
 * returns the weighted reasons that produced the score alongside the number
 * itself — that payload drives the "Synthesis" panel on the matching screens.
 *
 * The engine is a transparent weighted sum over five declared features with no
 * learned parameters. That is a deliberate design choice, not a limitation: it
 * is what allows a recommendation to be decomposed into named contributions,
 * a feature's maximum influence to be stated as a bound rather than estimated,
 * and the whole system to be audited for bias. See `fairness.ts`.
 */
export const MATCH_WEIGHTS: MatchWeights = {
  specialty: 33,
  interests: 28,
  capacity: 22,
  language: 17,
  // Zero on purpose. This programme recruits globally and pairs across
  // borders by design — where someone lives is asked on the application form
  // so the pair can agree a meeting time, not so the engine can prefer
  // neighbours. Left in the map rather than deleted from `MatchWeights`:
  // decisions recorded under an earlier policy still carry a `timezone`
  // contribution, and the breakdown shown for a new match should say
  // explicitly that geography was considered and given no weight.
  timezone: 0,
};

/**
 * The platform default policy.
 *
 * Programmes may run their own; every decision records which one applied, so
 * changing these weights never invalidates the explanation of a past decision.
 */
export const DEFAULT_POLICY: MatchingPolicy = {
  id: 'policy-default',
  // Bumped from 1 when geography was dropped. Every decision records the
  // policy id and version that produced it, so past recommendations keep the
  // explanation they were actually made under.
  version: 2,
  label: 'GHMP default weighting — borderless',
  weights: MATCH_WEIGHTS,
  scope: null,
  effectiveFrom: '2026-01-01T00:00:00.000Z',
  rationale:
    'Clinical specialty and shared research interests lead because they drive the ' +
    'substance of a mentorship. Capacity is weighted third but has the widest ' +
    'range, dropping to zero for a full mentor, so an unavailable mentor cannot ' +
    'head a shortlist. Geography carries no weight at all: the programme pairs ' +
    'across borders deliberately, and the four remaining weights were raised ' +
    'from 30/25/20/15 so the total still scales to 100 and scores stay ' +
    'comparable with earlier runs.',
};

const overlap = <T,>(a: T[], b: T[]) => a.filter((x) => b.includes(x));

function specialtyScore(mentee: Person, mentor: Person): number {
  if (mentee.specialty === mentor.specialty) return 100;
  if (mentee.interests.includes(mentor.specialty)) return 92;
  if (mentor.interests.includes(mentee.specialty)) return 80;
  return 40;
}

function interestScore(shared: number): number {
  if (shared >= 2) return 100;
  if (shared === 1) return 70;
  return 40;
}

function languageScore(sharedNonEnglish: number, sharedAny: number): number {
  if (sharedNonEnglish > 0) return 100;
  if (sharedAny > 0) return 70;
  return 20;
}

function timezoneScore(mentee: Person, mentor: Person): number {
  // Prefer mentors with similar timezone offsets. If either side omits an
  // explicit offset, fall back to a neutral mid score so lack of data does not
  // unduly penalise a pairing.
  const a = mentee.timezoneOffset;
  const b = mentor.timezoneOffset;
  if (a === undefined || b === undefined) return 70;
  const diff = Math.abs(a - b);
  if (diff === 0) return 100;
  if (diff <= 2) return 90;
  if (diff <= 4) return 80;
  if (diff <= 6) return 60;
  if (diff <= 9) return 40;
  return 20;
}

function capacityScore(remaining: number): number {
  if (remaining <= 0) return 0;
  if (remaining === 1) return 80;
  if (remaining === 2) return 92;
  return 100;
}

export function activeLoad(mentorId: string, mentorships: Mentorship[]): number {
  return mentorships.filter((m) => m.mentorId === mentorId && m.status === 'active').length;
}

/**
 * Orders mentees for batch matching by application time, oldest first.
 *
 * `appliedAt` is optional — rows seeded before the field existed have none —
 * so a missing value sorts as "oldest" rather than last: a pre-existing
 * record should not jump ahead of a genuine applicant just because it lacks
 * the timestamp, but it should not be pushed to the back of the queue either.
 * Does not mutate the input array.
 */
export function sortByApplicationOrder(people: Person[]): Person[] {
  return people
    .slice()
    .sort((a, b) => {
      const left = a.appliedAt ?? '';
      const right = b.appliedAt ?? '';
      return left < right ? -1 : left > right ? 1 : 0;
    });
}

/**
 * Scores a single mentee/mentor pairing.
 *
 * `mentorships` is the full set, used to derive the mentor's live workload and
 * the mentee's current mentorship health (which sets the projected uplift).
 */
export function scoreMatch(
  mentee: Person,
  mentor: Person,
  mentorships: Mentorship[],
  policy: MatchingPolicy = DEFAULT_POLICY,
): MatchResult {
  const weights = policy.weights;
  const sharedInterests = overlap(mentee.interests, mentor.interests);
  const sharedLanguages = overlap(mentee.languages, mentor.languages);
  const sharedNonEnglish = sharedLanguages.filter((l) => l !== 'English');

  const capacityTotal = mentor.capacity ?? 4;
  const capacityUsed = activeLoad(mentor.id, mentorships);
  const remaining = capacityTotal - capacityUsed;

  const parts = {
    specialty: specialtyScore(mentee, mentor),
    interests: interestScore(sharedInterests.length),
    capacity: capacityScore(remaining),
    language: languageScore(sharedNonEnglish.length, sharedLanguages.length),
    timezone: timezoneScore(mentee, mentor),
  };

  // Kept as a per-feature breakdown rather than only a total: this is what
  // makes a recommendation explainable after the fact, and it is recorded
  // verbatim on the decision so an auditor can reconstruct the arithmetic.
  const contributions = Object.fromEntries(
    (Object.keys(parts) as (keyof typeof parts)[]).map((key) => [
      key,
      +((parts[key] * weights[key]) / 100).toFixed(2),
    ]),
  ) as MatchWeights;

  const score = Math.round(
    Object.values(contributions).reduce((sum, points) => sum + points, 0),
  );

  const reasons: MatchReason[] = [];

  if (parts.specialty >= 80) {
    reasons.push({
      title: 'Clinical Specialty Alignment',
      detail:
        mentee.specialty === mentor.specialty
          ? `Direct alignment in ${mentor.specialty}, matching ${mentee.name.split(' ').slice(-1)[0]}'s current training focus.`
          : `${mentor.name} practises ${mentor.specialty}, the specialty ${mentee.name.split(' ').slice(-1)[0]} is actively targeting.`,
      weight: weights.specialty,
    });
  }

  if (sharedInterests.length > 0) {
    reasons.push({
      title:
        sharedInterests.includes('Global Health')
          ? 'Global Health Experience'
          : 'Shared Research Interests',
      detail: `Both list ${sharedInterests.slice(0, 2).join(' and ')}${
        sharedInterests.length > 2 ? ` (+${sharedInterests.length - 2} more)` : ''
      } among their focus areas.`,
      weight: weights.interests,
    });
  }

  if (sharedNonEnglish.length > 0) {
    reasons.push({
      title: 'Language Proficiency',
      detail: `Both operate fluently in ${sharedNonEnglish.join(' and ')}, critical for field placements.`,
      weight: weights.language,
    });
  }

  // Only ever stated when the running policy actually pays for it. Under the
  // borderless default this never fires — citing time zones as a reason for a
  // pairing they contributed nothing to would be an explanation the
  // arithmetic does not support.
  if (weights.timezone > 0 && parts.timezone >= 90) {
    reasons.push({
      title: 'Time zone compatibility',
      detail:
        mentee.timezoneOffset === mentor.timezoneOffset
          ? `Both in the same UTC offset (${mentor.timezoneOffset}), easing scheduling across time zones.`
          : `Similar time zone offsets (${mentee.timezoneOffset} vs ${mentor.timezoneOffset}), good for synchronous meetings.`,
      weight: weights.timezone,
    });
  }

  const concerns: string[] = [];
  if (remaining <= 0) {
    concerns.push(`${mentor.name} is at full capacity (${capacityUsed} of ${capacityTotal} mentees).`);
  } else if (remaining === 1) {
    concerns.push(
      `${mentor.name} is near capacity — this would be their final open slot (${capacityUsed} of ${capacityTotal} active).`,
    );
  }
  if (parts.specialty < 80) {
    concerns.push(`Specialty overlap is indirect (${mentee.specialty} vs ${mentor.specialty}).`);
  }
  if (sharedLanguages.length === 0) {
    concerns.push('No shared working language on file.');
  }

  const current = mentorships.find((m) => m.menteeId === mentee.id && m.status === 'active');
  const currentHealth = current ? computeHealth(current).score : 50;
  const projectedUplift = Math.min(30, Math.max(3, Math.round((score - currentHealth) * 0.22)));

  return {
    mentorId: mentor.id,
    menteeId: mentee.id,
    score,
    reasons,
    concerns,
    capacityUsed,
    capacityTotal,
    projectedUplift,
    policyId: policy.id,
    policyVersion: policy.version,
    contributions,
  };
}

/**
 * Ranks every eligible mentor for a mentee, best first.
 *
 * A mentor at full capacity is excluded outright, not merely scored down.
 * Capacity is a 20-point feature in the weighted sum — heavily penalised at
 * zero, but not zero *influence* — so without this a mentor with strong
 * specialty/interest/language overlap could still surface as the top
 * recommendation while unable to actually take the mentee. A shortlist is a
 * promise the coordinator can act on every entry in it; this is what keeps
 * that true.
 */
export function rankMentors(
  mentee: Person,
  mentors: Person[],
  mentorships: Mentorship[],
  limit = 5,
  policy: MatchingPolicy = DEFAULT_POLICY,
): MatchResult[] {
  // Only mentors from the SYP's own category (General or WMW) are candidates.
  const category = categoryOf(mentee);
  return mentors
    .filter((m) => m.role === 'mentor' && categoryOf(m) === category)
    .map((mentor) => scoreMatch(mentee, mentor, mentorships, policy))
    .filter((result) => result.capacityUsed < result.capacityTotal)
    .sort(
      (a, b) =>
        b.score - a.score ||
        // Equal scores used to go to whichever mentor the database listed
        // first, so one mentor filled up while equally good ones waited. A
        // tie now goes to the mentor with the lighter load, so work spreads…
        a.capacityUsed / a.capacityTotal - b.capacityUsed / b.capacityTotal ||
        // …and a tie on that too is broken by a fixed draw per pairing:
        // repeatable, but unrelated to list order, name or institution.
        tieDraw(mentee.id, a.mentorId) - tieDraw(mentee.id, b.mentorId),
    )
    .slice(0, limit);
}

/** A repeatable number in [0, 1) for one mentee–mentor pair (FNV-1a), used only to break exact ties. */
export function tieDraw(menteeId: string, mentorId: string): number {
  let h = 0x811c9dc5;
  for (const ch of `${menteeId}|${mentorId}`) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) / 2 ** 32;
}

/**
 * Where a specific mentor placed in the ranking for a mentee.
 *
 * Recorded on every decision so the programme can measure how often
 * coordinators take the engine's advice — the agreement rate between the
 * automated engine and the manual judgement it is replacing.
 *
 * Ranks over the *whole* mentor pool, not a truncated shortlist, so a
 * coordinator picking someone outside the visible top five is still recorded
 * with their true position rather than as "not recommended".
 */
export function recommendationRank(
  mentee: Person,
  mentorId: string,
  mentors: Person[],
  mentorships: Mentorship[],
  policy: MatchingPolicy = DEFAULT_POLICY,
): number | null {
  const ranked = rankMentors(mentee, mentors, mentorships, mentors.length, policy);
  const index = ranked.findIndex((r) => r.mentorId === mentorId);
  return index === -1 ? null : index + 1;
}
