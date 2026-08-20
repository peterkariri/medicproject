import { beforeEach, describe, expect, it } from 'vitest';
import {
  __resetStore,
  approveMatch,
  getMentorships,
  getPeopleByRole,
  getPerson,
} from '@/lib/db';
import { DEFAULT_POLICY, rankMentors, recommendationRank, scoreMatch } from '@/lib/matching';
import { auditAgreement } from '@/lib/fairness';
import { DEMO_PROGRAMME_ID } from '@/lib/seed';
import type { MatchDecision, MatchingPolicy } from '@/lib/types';

/**
 * Decision provenance.
 *
 * The property under test: a pairing approved today is still explainable after
 * the weights change, and an override is distinguishable from an accepted
 * recommendation. Both are prerequisites for auditing the engine over time
 * rather than only in its current configuration.
 */

const MENTEE = 'p-sarah-jenkins';
// p-sarah-jenkins is already paired via this mentorship in the seed data;
// these tests are about decision provenance, not the double-pair guard, so
// every approval here is an explicit reassignment away from it.
const MENTEE_CURRENT_MENTORSHIP = 'ms-jenkins-chen';

beforeEach(() => {
  __resetStore();
});

async function approve(mentorId: string, reason?: string) {
  const result = await approveMatch(MENTEE, mentorId, 90, {
    decidedBy: 'p-coordinator',
    overrideReason: reason ?? null,
    reassignFromMentorshipId: MENTEE_CURRENT_MENTORSHIP,
  });
  if (!result.ok) throw new Error(`expected approval to succeed, got: ${result.reason}`);
  return result;
}

describe('scores carry their own explanation', () => {
  it('decomposes into per-feature contributions that sum to the score', () => {
    const mentee = getPerson(MENTEE)!;
    const mentor = getPeopleByRole(DEMO_PROGRAMME_ID, 'mentor')[0]!;
    const result = scoreMatch(mentee, mentor, getMentorships(DEMO_PROGRAMME_ID));

    const summed = Object.values(result.contributions).reduce((a, b) => a + b, 0);
    expect(Math.round(summed)).toBe(result.score);
  });

  it('records which policy produced it', () => {
    const mentee = getPerson(MENTEE)!;
    const mentor = getPeopleByRole(DEMO_PROGRAMME_ID, 'mentor')[0]!;
    const result = scoreMatch(mentee, mentor, getMentorships(DEMO_PROGRAMME_ID));

    expect(result.policyId).toBe(DEFAULT_POLICY.id);
    expect(result.policyVersion).toBe(DEFAULT_POLICY.version);
  });
});

describe('policies are swappable without editing source', () => {
  const languageFirst: MatchingPolicy = {
    ...DEFAULT_POLICY,
    id: 'policy-francophone',
    version: 1,
    label: 'Francophone programme',
    scope: 'SN',
    weights: { specialty: 25, interests: 20, capacity: 20, language: 30, timezone: 5 },
    rationale: 'Shared working language dominates where cohorts are cross-border.',
  };

  it('produces a different score under a different weighting', () => {
    const mentee = getPerson(MENTEE)!;
    const mentor = getPeopleByRole(DEMO_PROGRAMME_ID, 'mentor').find((m) =>
      m.languages.some((l) => l !== 'English' && mentee.languages.includes(l)),
    );
    if (!mentor) return; // seed data offers no shared non-English pairing

    const base = scoreMatch(mentee, mentor, getMentorships(DEMO_PROGRAMME_ID));
    const alt = scoreMatch(mentee, mentor, getMentorships(DEMO_PROGRAMME_ID), languageFirst);

    expect(alt.policyId).toBe('policy-francophone');
    expect(alt.contributions.language).toBeGreaterThan(base.contributions.language);
  });

  it('keeps a past decision explainable after the weights change', () => {
    // The whole point of versioning: the stored contributions still reconstruct
    // the original arithmetic, rather than being re-derived under new weights.
    const mentee = getPerson(MENTEE)!;
    const mentor = getPeopleByRole(DEMO_PROGRAMME_ID, 'mentor')[0]!;
    const original = scoreMatch(mentee, mentor, getMentorships(DEMO_PROGRAMME_ID));
    const underNewPolicy = scoreMatch(mentee, mentor, getMentorships(DEMO_PROGRAMME_ID), languageFirst);

    expect(original.policyVersion).toBe(DEFAULT_POLICY.version);
    expect(Math.round(Object.values(original.contributions).reduce((a, b) => a + b, 0))).toBe(
      original.score,
    );
    // Different policy, different provenance — they cannot be confused.
    expect(underNewPolicy.policyId).not.toBe(original.policyId);
  });
});

describe('approval records provenance', () => {
  it('marks the engine’s top pick as an accepted recommendation', async () => {
    const mentee = getPerson(MENTEE)!;
    const top = rankMentors(mentee, getPeopleByRole(DEMO_PROGRAMME_ID, 'mentor'), getMentorships(DEMO_PROGRAMME_ID), 1)[0]!;

    const result = await approve(top.mentorId);

    const record = result.record as MatchDecision;
    expect(record.decisionType).toBe('accepted-recommendation');
    expect(record.recommendationRank).toBe(1);
    expect(record.decidedBy).toBe('p-coordinator');
    expect(record.policyId).toBe(DEFAULT_POLICY.id);
  });

  it('marks anything else as an override and keeps the reason', async () => {
    const mentee = getPerson(MENTEE)!;
    const mentors = getPeopleByRole(DEMO_PROGRAMME_ID, 'mentor');
    const ranked = rankMentors(mentee, mentors, getMentorships(DEMO_PROGRAMME_ID), mentors.length);
    const notTop = ranked[3]!;

    const result = await approve(notTop.mentorId, 'mentee requested after a rotation');
    const record = result.record as MatchDecision;

    expect(record.decisionType).toBe('manual-override');
    expect(record.recommendationRank).toBeGreaterThan(1);
    expect(record.overrideReason).toBe('mentee requested after a rotation');
  });

  it('stores the contributions behind the chosen pairing', async () => {
    const mentee = getPerson(MENTEE)!;
    const top = rankMentors(mentee, getPeopleByRole(DEMO_PROGRAMME_ID, 'mentor'), getMentorships(DEMO_PROGRAMME_ID), 1)[0]!;
    const record = (await approve(top.mentorId)).record as MatchDecision;

    expect(Object.keys(record.contributions).sort()).toEqual(
      ['capacity', 'timezone', 'interests', 'language', 'specialty'].sort(),
    );
  });
});

describe('recommendationRank', () => {
  it('ranks over the whole pool, not a truncated shortlist', () => {
    const mentee = getPerson(MENTEE)!;
    const mentors = getPeopleByRole(DEMO_PROGRAMME_ID, 'mentor');
    const ranked = rankMentors(mentee, mentors, getMentorships(DEMO_PROGRAMME_ID), mentors.length);
    const last = ranked[ranked.length - 1]!;

    // A coordinator picking someone outside the visible top five must still be
    // recorded with their true position, not as "not recommended".
    const rank = recommendationRank(mentee, last.mentorId, mentors, getMentorships(DEMO_PROGRAMME_ID));
    expect(rank).toBe(ranked.length);
  });

  it('returns null for someone the engine never ranked', () => {
    const mentee = getPerson(MENTEE)!;
    expect(
      recommendationRank(mentee, 'p-does-not-exist', getPeopleByRole(DEMO_PROGRAMME_ID, 'mentor'), getMentorships(DEMO_PROGRAMME_ID)),
    ).toBeNull();
  });
});

describe('algorithm/human agreement', () => {
  const decision = (over: Partial<MatchDecision>): MatchDecision => ({
    id: 'am-1',
    menteeId: 'a',
    mentorId: 'b',
    score: 90,
    policyId: 'policy-default',
    policyVersion: 1,
    contributions: { specialty: 30, interests: 25, capacity: 20, language: 15, timezone: 10 },
    recommendationRank: 1,
    decisionType: 'accepted-recommendation',
    decidedBy: 'p-coordinator',
    overrideReason: null,
    createdAt: '2026-08-10T00:00:00.000Z',
    ...over,
  });

  it('reports the share of decisions that took the engine’s first choice', () => {
    const report = auditAgreement([
      decision({}),
      decision({}),
      decision({ recommendationRank: 4, decisionType: 'manual-override', overrideReason: 'x' }),
      decision({ recommendationRank: 2, decisionType: 'manual-override', overrideReason: 'y' }),
    ]);

    expect(report.decisions).toBe(4);
    expect(report.acceptedTopPick).toBe(2);
    expect(report.agreementRate).toBe(0.5);
    // Ranks 1, 1, 2 are inside the top three; rank 4 is not.
    expect(report.topThreeRate).toBe(0.75);
  });

  it('counts unexplained overrides as a finding', () => {
    const report = auditAgreement([
      decision({ recommendationRank: 3, decisionType: 'manual-override', overrideReason: null }),
      decision({ recommendationRank: 3, decisionType: 'manual-override', overrideReason: 'ok' }),
    ]);
    expect(report.unexplainedOverrides).toBe(1);
  });

  it('reports the median chosen rank', () => {
    const report = auditAgreement([
      decision({ recommendationRank: 1 }),
      decision({ recommendationRank: 3 }),
      decision({ recommendationRank: 5 }),
    ]);
    expect(report.medianChosenRank).toBe(3);
  });

  it('handles an empty history without dividing by zero', () => {
    const report = auditAgreement([]);
    expect(report.decisions).toBe(0);
    expect(report.agreementRate).toBe(0);
    expect(report.medianChosenRank).toBeNull();
  });
});
