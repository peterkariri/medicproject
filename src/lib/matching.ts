import { computeHealth } from './health';
import type { MatchReason, MatchResult, Mentorship, Person } from './types';

/**
 * Mentor/mentee compatibility scoring.
 *
 * Every recommendation the product shows must be explainable, so the engine
 * returns the weighted reasons that produced the score alongside the number
 * itself — that payload drives the "Synthesis" panel on the matching screens.
 */
export const MATCH_WEIGHTS = {
  specialty: 30,
  interests: 25,
  capacity: 20,
  language: 15,
  geography: 10,
} as const;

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

function geographyScore(mentee: Person, mentor: Person): number {
  if (mentee.location === mentor.location) return 100;
  if (mentee.institutionId === mentor.institutionId) return 90;
  return 55;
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
 * Scores a single mentee/mentor pairing.
 *
 * `mentorships` is the full set, used to derive the mentor's live workload and
 * the mentee's current mentorship health (which sets the projected uplift).
 */
export function scoreMatch(
  mentee: Person,
  mentor: Person,
  mentorships: Mentorship[],
): MatchResult {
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
    geography: geographyScore(mentee, mentor),
  };

  const score = Math.round(
    (Object.keys(parts) as (keyof typeof parts)[]).reduce(
      (sum, key) => sum + (parts[key] * MATCH_WEIGHTS[key]) / 100,
      0,
    ),
  );

  const reasons: MatchReason[] = [];

  if (parts.specialty >= 80) {
    reasons.push({
      title: 'Clinical Specialty Alignment',
      detail:
        mentee.specialty === mentor.specialty
          ? `Direct alignment in ${mentor.specialty}, matching ${mentee.name.split(' ').slice(-1)[0]}'s current training focus.`
          : `${mentor.name} practises ${mentor.specialty}, the specialty ${mentee.name.split(' ').slice(-1)[0]} is actively targeting.`,
      weight: MATCH_WEIGHTS.specialty,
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
      weight: MATCH_WEIGHTS.interests,
    });
  }

  if (sharedNonEnglish.length > 0) {
    reasons.push({
      title: 'Language Proficiency',
      detail: `Both operate fluently in ${sharedNonEnglish.join(' and ')}, critical for field placements.`,
      weight: MATCH_WEIGHTS.language,
    });
  }

  if (parts.geography >= 90) {
    reasons.push({
      title: 'Geographic Proximity',
      detail:
        mentee.location === mentor.location
          ? `Both based in ${mentor.location}, enabling in-person clinical shadowing.`
          : 'Same institution, so shadowing and joint rounds are straightforward to arrange.',
      weight: MATCH_WEIGHTS.geography,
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
  };
}

/** Ranks every eligible mentor for a mentee, best first. */
export function rankMentors(
  mentee: Person,
  mentors: Person[],
  mentorships: Mentorship[],
  limit = 5,
): MatchResult[] {
  return mentors
    .filter((m) => m.role === 'mentor')
    .map((mentor) => scoreMatch(mentee, mentor, mentorships))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
